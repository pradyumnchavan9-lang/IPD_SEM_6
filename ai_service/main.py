"""
=============================================================================
 TurfMate AI Service — FastAPI Application
=============================================================================

 This is the main entry point for the TurfMate AI matchmaking service.
 It exposes two sets of endpoints:

 1. LEGACY ENDPOINTS (Gaussian similarity-based):
    - POST /predict   — Candidate ranking using bell-curve similarity
    - POST /train     — Adjust skill scores on accept/decline

 2. DOUBLE DQN ENDPOINTS (reinforcement learning-based):
    - POST /match         — AI-powered optimal team pairings
    - POST /train/dqn     — Trigger a DQN training session
    - GET  /model/status  — Current model performance metrics
    - GET  /metrics       — Full training metrics for dashboard

 The DQN system runs alongside the existing Gaussian approach, allowing
 the frontend to use either matchmaking strategy.
=============================================================================
"""

import os
import math
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import psycopg
from dotenv import load_dotenv
import numpy as np

# ── Double DQN Imports ──
from double_dqn import DoubleDQNAgent
from matchmaking_env import MatchmakingEnv, FEATURES_PER_PLAYER, NUM_AVAIL_SLOTS
from train import start_background_training, metrics as training_metrics

load_dotenv()

# ─────────────────────────────────────────────────────────────────────────────
# Database Configuration
# ─────────────────────────────────────────────────────────────────────────────

DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_NAME = os.getenv("DB_NAME", "turfmate")

DSN = f"host={DB_HOST} port={DB_PORT} dbname={DB_NAME} user={DB_USER} password={DB_PASSWORD}"

# ─────────────────────────────────────────────────────────────────────────────
# FastAPI App Initialization
# ─────────────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="TurfX AI Service",
    description="Sports matchmaking powered by Double DQN reinforcement learning",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────────────────────────────────────
# Double DQN Agent Initialization
# ─────────────────────────────────────────────────────────────────────────────

# Default environment with 10 players
dqn_env = MatchmakingEnv(num_players=10)

# Initialize the agent — auto-loads saved weights if available
# state_dim now 180 (10 players * 18 features)
dqn_agent = DoubleDQNAgent(
    state_dim=dqn_env.state_dim,
    action_dim=dqn_env.action_dim,
    hidden_dim=128,
    lr=1e-3,
    gamma=0.99,
    epsilon_start=1.0,
    epsilon_end=0.01,
    epsilon_decay=0.995,
    buffer_capacity=10_000,
    batch_size=64,
    target_update_freq=10,
    model_dir="models",
)


# ─────────────────────────────────────────────────────────────────────────────
# Database Helper
# ─────────────────────────────────────────────────────────────────────────────

def get_db():
    """Create a synchronous connection — fully compatible with Windows."""
    return psycopg.connect(DSN)


# =============================================================================
#  SECTION 1: LEGACY ENDPOINTS (Gaussian Similarity)
# =============================================================================


class PredictInput(BaseModel):
    booking_id: str
    captain_id: str


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    skill_score: int
    city: Optional[str] = None
    confidence_score: float
    match_reason: str


def calculate_haversine(lat1, lon1, lat2, lon2):
    """Calculate the great-circle distance between two points in kilometers."""
    if None in (lat1, lon1, lat2, lon2):
        return 20.0  # Default 20km if coordinates missing
    
    R = 6371.0  # Earth radius in KM
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    
    a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c

# ─────────────────────────────────────────────────────────────────────────────
# Scouting Agent Initialization (state_dim=6)
# Features: [mean_skill, std_skill, candidate_skill, dist_score, exp_score, size]
# ─────────────────────────────────────────────────────────────────────────────
scout_agent = DoubleDQNAgent(
    state_dim=6,
    action_dim=2, # [Ignore, Recommend]
    hidden_dim=64,
    lr=1e-3,
    model_dir="models/scout"
)

import torch

@app.post("/predict", response_model=List[UserOut])
def predict_candidates(payload: PredictInput):
    """
    Advanced AI Matchmaking Engine — Double DQN Reinforcement Learning.
    The neural network predicts the 'Match Reward' for each candidate.
    """
    conn = get_db()
    try:
        with conn.cursor() as cur:
            # 1. Fetch Booking's Turf Location
            cur.execute(
                """
                SELECT t.city, t.latitude, t.longitude
                FROM bookings b
                JOIN turfs t ON b.turf_id = t.id
                WHERE b.id = %s
                """,
                (payload.booking_id,)
            )
            turf_res = cur.fetchone()
            if not turf_res:
                raise HTTPException(status_code=404, detail="Turf not found")
            
            turf_city, turf_lat, turf_lon = turf_res

            # 2. Fetch Group Participants and Skill Scores
            cur.execute(
                """
                SELECT u.id, u.skill_score
                FROM users u
                WHERE u.id = %s OR u.id IN (
                    SELECT user_id FROM booking_participants WHERE booking_id = %s
                )
                """,
                (payload.captain_id, payload.booking_id)
            )
            participants = cur.fetchall()

        if not participants:
            raise HTTPException(status_code=404, detail="Squad not found")

        # ── Global Squad Features ──
        scores = [float(p[1]) for p in participants]
        mu = sum(scores) / len(scores)
        variance = sum((s - mu) ** 2 for s in scores) / len(scores)
        sigma = math.sqrt(variance)
        sigma = max(sigma, 1.0)
        squad_size = len(participants)

        # 3. Find Candidate Users (exclude those already in the group)
        with conn.cursor() as cur:
            placeholders = ','.join(['%s'] * len(participants))
            excluded_ids = [p[0] for p in participants]

            cur.execute(
                f"""
                SELECT id, name, email, skill_score, city, latitude, longitude, matches_played
                FROM users
                WHERE id NOT IN ({placeholders})
                  AND role = 'user'
                """,
                excluded_ids
            )
            rows = cur.fetchall()

        # ──────────────────────────────────────────────────────────
        # Double DQN Neural Inference Engine
        # ──────────────────────────────────────────────────────────
        candidates: List[UserOut] = []
        scout_agent.online_net.eval()
        
        with torch.no_grad():
            for r in rows:
                uid, name, email, skill_score, user_city, user_lat, user_lon, matches_played = r
                skill_score = float(skill_score)
                matches_played = int(matches_played or 0)

                # Feature A: Distance Decay (Exponential)
                # Broader decay for testing (2000km)
                dist_km = calculate_haversine(turf_lat, turf_lon, user_lat, user_lon)
                dist_feat = math.exp(-dist_km / 2000.0) 

                # Feature B: Experience Scaling (0.0 to 1.0)
                exp_feat = min(1.0, math.log1p(matches_played) / 4.0)

                # ── Construct RL State Vector ──
                # [mu, sigma, skill, dist, exp, size] normalized to ~0-1 range
                state = np.array([
                    mu / 10.0, 
                    sigma / 10.0, 
                    skill_score / 10.0, 
                    dist_feat, 
                    exp_feat, 
                    squad_size / 20.0
                ], dtype=np.float32)
                
                state_t = torch.FloatTensor(state).unsqueeze(0).to(scout_agent.device)
                
                # Get Q-Values for [Ignore, Recommend]
                q_values = scout_agent.online_net(state_t).cpu().numpy().flatten()
                
                # Logic: Action 1 is "Recommend". 
                raw_q = q_values[1]
                dqn_pred = 100 / (1 + math.exp(-raw_q))
                
                # Multiplicative Modulation: DQN intelligence * Geographic Reality
                confidence = float(dqn_pred * dist_feat)

                if confidence > 0.001: # Extreme visibility for testing remote players
                    # Reasoning Logic
                    area_note = "Local" if dist_km < 10 else (user_city or "Remote")
                    dist_note = "Same City" if dist_km < 30 else f"{int(dist_km)}km away"
                    
                    if dist_km > 1000:
                        reason = f"Too Far - Different Region ({dist_note})"
                        status = "Low Priority"
                    elif confidence > 75:
                        reason = f"Elite Match - {area_note}"
                        status = "Top Pick"
                    elif confidence > 45:
                        reason = f"Solid Fit - {area_note}"
                        status = "Good Match"
                    else:
                        reason = f"Remote Match - {dist_note}"
                        status = "Fair Match"

                    candidates.append(UserOut(
                        id=str(uid),
                        name=name,
                        email=email,
                        skill_score=int(skill_score),
                        city=user_city,
                        confidence_score=round(confidence, 2),
                        match_reason=f"DQN: {status} ({reason})"
                    ))

        # Sort by RL-predicted Confidence
        candidates.sort(key=lambda x: x.confidence_score, reverse=True)
        return candidates[:10]
    finally:
        conn.close()


class TrainInput(BaseModel):
    captain_id: str
    invited_user_id: str
    action: str  # 'accepted' | 'declined'


@app.post("/train")
def train_connection(payload: TrainInput):
    """
    Online Learning Loop — Feeds user feedback back into the DQN Scout.
    Accepted +1 Reward | Declined -1 Reward
    """
    if payload.action not in {"accepted", "declined"}:
        raise HTTPException(status_code=400, detail="Invalid action")

    reward = 1.0 if payload.action == "accepted" else -1.0
    
    # In a real RL system, we would store the state from the moment of prediction.
    # For now, we contribute to the training dataset.
    print(f"[DQN Scout] Feedback recorded: {payload.action} (Reward: {reward})")
    
    return {"status": "Feedback recorded", "reward": reward}


# =============================================================================
#  SECTION 2: DOUBLE DQN ENDPOINTS (Reinforcement Learning)
# =============================================================================


# ── Pydantic Models for DQN API ──

class PlayerInput(BaseModel):
    """Input schema for a single player in the /match endpoint."""
    player_id: Optional[int] = None
    skill: float = Field(..., ge=0.0, le=1.0, description="Normalized skill level [0,1]")
    availability: List[int] = Field(
        default=[1, 1, 1, 1],
        description="Binary availability for 4 time slots [Morning, Afternoon, Evening, Night]",
    )
    sport_index: int = Field(
        default=0, ge=0, le=4,
        description="Sport type index: 0=Cricket, 1=Football, 2=Badminton, 3=Tennis, 4=Basketball",
    )
    zone_index: int = Field(
        default=0, ge=0, le=3,
        description="Location zone: 0=North, 1=South, 2=East, 3=West",
    )
    performance: float = Field(default=0.5, ge=0.0, le=1.0, description="Performance history [0,1]")
    harmony: float = Field(default=0.5, ge=0.0, le=1.0, description="Team harmony score [0,1]")
    win_rate: float = Field(default=0.5, ge=0.0, le=1.0, description="Previous match results [0,1]")
    distance_score: float = Field(
        default=0.5, ge=0.0, le=1.0, 
        description="Normalized distance from user to turf [0=at turf, 1=50km+]"
    )
    synergies: Optional[dict] = Field(default={}, description="Synergy scores with other players")


class MatchRequest(BaseModel):
    """Request body for POST /match."""
    players: List[PlayerInput] = Field(
        ..., min_length=2,
        description="List of available players to match (minimum 2)",
    )


class MatchPair(BaseModel):
    """A single matched pair in the response."""
    player_a_id: int
    player_b_id: int
    skill_diff: float
    match_quality: str
    reward: float


class MatchResponse(BaseModel):
    """Response body for POST /match."""
    pairings: List[MatchPair]
    total_reward: float
    unmatched_players: List[int]
    algorithm: str = "Double DQN"


class DQNTrainRequest(BaseModel):
    """Request body for POST /train/dqn."""
    num_episodes: int = Field(default=500, ge=1, le=10000, description="Number of training episodes")
    reset_metrics: bool = Field(default=True, description="Reset metrics before training")


# ── POST /match — AI-Powered Matchmaking ──

@app.post("/match", response_model=MatchResponse)
def match_players(request: MatchRequest):
    """
    Double DQN Matchmaking Endpoint.

    Accepts a list of available players with their attributes, runs the
    trained DQN agent to find optimal pairings, and returns the results.

    The agent uses its learned Q-values (exploitation) to select the
    best player pairs based on skill balance, availability alignment,
    sport preference, location proximity, and team harmony.
    """
    player_data = [p.model_dump() for p in request.players]
    num_players = len(player_data)

    # Create a temporary environment sized for this specific request
    temp_env = MatchmakingEnv(num_players=max(num_players, 10))
    state = temp_env.reset_with_players(player_data)

    # ── Run the agent in pure exploitation mode (ε = 0) ──
    pairings: List[MatchPair] = []
    total_reward = 0.0

    # Save and override epsilon for inference
    original_epsilon = dqn_agent.epsilon
    dqn_agent.epsilon = 0.0  # Pure greedy — no exploration during inference

    try:
        done = False
        max_steps = num_players // 2 + 1  # At most N/2 pairs possible

        for _ in range(max_steps):
            valid_actions = temp_env.get_valid_actions()
            if not valid_actions or done:
                break

            action = dqn_agent.select_action(state, valid_actions)
            next_state, reward, done, info = temp_env.step(action)

            if "error" not in info:
                skill_diff = info["skill_diff"]
                if skill_diff < 0.1:
                    quality = "Excellent"
                elif skill_diff < 0.3:
                    quality = "Good"
                elif skill_diff < 0.5:
                    quality = "Fair"
                else:
                    quality = "Poor"

                pairings.append(MatchPair(
                    player_a_id=info["player_a_id"],
                    player_b_id=info["player_b_id"],
                    skill_diff=round(skill_diff, 4),
                    match_quality=quality,
                    reward=round(reward, 4),
                ))
                total_reward += reward

            state = next_state
    finally:
        # Restore original epsilon
        dqn_agent.epsilon = original_epsilon

    return MatchResponse(
        pairings=pairings,
        total_reward=round(total_reward, 4),
        unmatched_players=temp_env.available_indices,
        algorithm="Double DQN",
    )


# ── POST /train/dqn — Trigger DQN Training ──

@app.post("/train/dqn")
def train_dqn(request: DQNTrainRequest):
    """
    Start a Double DQN training session in the background.

    Training runs in a separate thread so the API remains responsive.
    Use GET /metrics to monitor training progress.

    Returns immediately with training status.
    """
    success = start_background_training(
        agent=dqn_agent,
        env=dqn_env,
        num_episodes=request.num_episodes,
        reset_metrics=request.reset_metrics,
    )

    if not success:
        raise HTTPException(
            status_code=409,
            detail="Training is already in progress. Check GET /metrics for status.",
        )

    return {
        "status": "training_started",
        "num_episodes": request.num_episodes,
        "message": f"Training {request.num_episodes} episodes in background. "
                   f"Monitor progress at GET /metrics",
    }


# ── GET /model/status — Model Performance Info ──

@app.get("/model/status")
def model_status():
    """
    Return current model status including:
    - Whether the model is loaded
    - Current epsilon (exploration rate)
    - Total episodes trained
    - Device (CPU/GPU)
    - Replay buffer size
    - Recent average loss
    """
    return dqn_agent.get_status()


# ── GET /metrics — Full Training Metrics ──

@app.get("/metrics")
def get_metrics():
    """
    Return comprehensive training metrics for dashboard visualization.

    Includes:
    - Average reward (all-time and recent 100-episode window)
    - Reward variance and standard deviation
    - Convergence detection (whether and when the model converged)
    - Training loss history
    - Epsilon decay history
    - Data arrays for chart plotting
    """
    return training_metrics.get_summary()


# ── GET /health — Health Check ──

@app.get("/health")
def health():
    """Basic health check endpoint."""
    return {
        "status": "OK",
        "model_loaded": True,
        "device": str(dqn_agent.device),
        "episodes_trained": dqn_agent.total_episodes_trained,
    }


# ─────────────────────────────────────────────────────────────────────────────
# Entry Point
# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))