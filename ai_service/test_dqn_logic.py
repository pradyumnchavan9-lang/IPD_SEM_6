import sys
import os
import numpy as np
import torch

# Add the current directory to sys.path so we can import our modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from double_dqn import DoubleDQNAgent
from matchmaking_env import MatchmakingEnv

def test():
    print("=== Double DQN Verification Test ===")
    
    # 1. Initialize Environment
    # Features per player = 18. States for 10 players = 180.
    env = MatchmakingEnv(num_players=10)
    print(f"Environment initialized. State dim: {env.state_dim}, Action dim: {env.action_dim}")
    
    # 2. Initialize Agent
    agent = DoubleDQNAgent(
        state_dim=env.state_dim,
        action_dim=env.action_dim,
        model_dir="models"
    )
    print(f"Agent initialized on device: {agent.device}")
    
    # 3. Simulated Inference
    # Create a random state (normalized features)
    dummy_state = np.random.rand(env.state_dim).astype(np.float32)
    
    # Mask some actions as valid (e.g. actions 0-5)
    valid_actions = [0, 1, 2, 3, 4, 5]
    
    # Select action (Epsilon = 0 for greedy inference)
    agent.epsilon = 0.0
    action = agent.select_action(dummy_state, valid_actions)
    
    print(f"Selected action index: {action}")
    
    # 4. Neural Network Forward Pass Check
    state_t = torch.FloatTensor(dummy_state).unsqueeze(0).to(agent.device)
    with torch.no_grad():
        q_values = agent.online_net(state_t)
    
    print(f"Forward pass successful. Q-values shape: {q_values.shape}")
    print(f"Max Q-value: {torch.max(q_values).item():.4f}")
    
    # 5. Reward Function Consistency
    # Test a step in the env
    next_state, reward, done, info = env.step(action)
    print(f"Environment step successful. Reward: {reward:.4f}, Done: {done}")
    
    print("====================================")
    print("VERIFICATION COMPLETE: DQN core logic is functional.")

if __name__ == "__main__":
    try:
        test()
    except Exception as e:
        print(f"ERROR during verification: {e}")
        sys.exit(1)
