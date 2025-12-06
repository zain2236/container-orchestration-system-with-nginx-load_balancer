#!/usr/bin/env node
/**
 * Mini Kubernetes Orchestrator
 * This script manages Docker containers:
 * 1. Starts containers
 * 2. Checks if containers are alive
 * 3. Restarts containers if they stop
 */
const Docker = require('dockerode');
const axios = require('axios');

// Configuration
const CONTAINER_IMAGE = 'mini-k8s-app:latest';
const CONTAINER_COUNT = 3; // Number of containers to run
const HEALTH_CHECK_INTERVAL = 5000; // Check every 5 seconds (in milliseconds)
const CONTAINER_NAME_PREFIX = 'mini-k8s-container';

class MiniOrchestrator {
  constructor() {
    try {
      // Auto-detect Docker socket path (supports Docker Desktop and traditional Docker)
      const fs = require('fs');
      const path = require('path');
      const os = require('os');
      
      let socketPath = '/var/run/docker.sock'; // Default Linux socket
      
      // Check for Docker Desktop socket (common on Linux with Docker Desktop)
      const dockerDesktopSocket = path.join(os.homedir(), '.docker/desktop/docker.sock');
      if (fs.existsSync(dockerDesktopSocket)) {
        socketPath = dockerDesktopSocket;
        console.log('✓ Detected Docker Desktop');
      } else if (process.env.DOCKER_HOST) {
        // Use DOCKER_HOST environment variable if set
        socketPath = process.env.DOCKER_HOST.replace('unix://', '');
      }
      
      // Create Docker client with detected socket path
      this.client = new Docker({ socketPath });
      console.log('✓ Initialized Docker client');
    } catch (error) {
      console.error('\n✗ Error creating Docker client:', error.message);
      console.error('\nPlease check:');
      console.error('1. Is Docker installed? Run: docker --version');
      console.error('2. Is Docker running? Check: docker ps');
      console.error('3. For Docker Desktop: Make sure Docker Desktop is running');
      console.error('4. For traditional Docker: Try: sudo systemctl start docker');
      console.error('   And add yourself to docker group: sudo usermod -aG docker $USER\n');
      process.exit(1);
    }
    
    this.runningContainers = {};
  }

  async checkDockerConnection() {
    try {
      await this.client.ping();
      console.log('✓ Connected to Docker');
      return true;
    } catch (error) {
      console.error('\n✗ Cannot connect to Docker daemon!');
      console.error('Error:', error.message);
      console.error('\nPlease check:');
      console.error('1. Is Docker daemon running? Try: sudo systemctl start docker');
      console.error('2. Are you in the docker group? Try: sudo usermod -aG docker $USER');
      console.error('   Then log out and log back in, or run: newgrp docker');
      console.error('3. Check socket permissions: ls -l /var/run/docker.sock\n');
      return false;
    }
  }

  async buildImage() {
    console.log('\n[1/4] Building Docker image...');
    try {
      // Check if image exists
      const images = await this.client.listImages({ filters: { reference: [CONTAINER_IMAGE] } });
      
      if (images.length === 0) {
        console.log(`Building image: ${CONTAINER_IMAGE}`);
        
        // Use simple docker CLI approach
        const { exec } = require('child_process');
        const { promisify } = require('util');
        const execPromise = promisify(exec);
        
        try {
          await execPromise(`docker build -t ${CONTAINER_IMAGE} .`);
          console.log('✓ Image built successfully');
        } catch (error) {
          if (error.message.includes('ENOENT') || error.message.includes('docker.sock') || 
              error.message.includes('connect')) {
            throw new Error('Cannot connect to Docker daemon. Is Docker running?');
          }
          throw new Error(`Docker build failed: ${error.message}`);
        }
      } else {
        console.log('✓ Image already exists');
      }
    } catch (error) {
      console.error(`\n✗ Error building image: ${error.message}`);
      if (error.message.includes('docker.sock') || error.message.includes('ENOENT') ||
          error.message.includes('connect') || error.code === 'ENOENT') {
        console.error('\nDocker daemon is not accessible. Please:');
        console.error('1. Start Docker: sudo systemctl start docker');
        console.error('2. Add yourself to docker group: sudo usermod -aG docker $USER');
        console.error('   Then log out and log back in, or run: newgrp docker');
        console.error('3. Check socket permissions: ls -l /var/run/docker.sock\n');
      }
      throw error;
    }
  }

  async startContainers() {
    console.log(`\n[2/4] Starting ${CONTAINER_COUNT} containers...`);
    
    // Create network if it doesn't exist
    const networkName = 'mini-k8s-network';
    try {
      await this.client.getNetwork(networkName).inspect();
    } catch (error) {
      await this.client.createNetwork({ Name: networkName });
      console.log(`✓ Created network: ${networkName}`);
    }
    
    for (let i = 1; i <= CONTAINER_COUNT; i++) {
      const containerName = `${CONTAINER_NAME_PREFIX}-${i}`;
      try {
        // Remove container if it already exists
        try {
          const oldContainer = this.client.getContainer(containerName);
          await oldContainer.remove({ force: true });
        } catch (error) {
          // Container doesn't exist, that's fine
        }
        
        // Start new container
        const container = await this.client.createContainer({
          Image: CONTAINER_IMAGE,
          name: containerName,
          ExposedPorts: { '5000/tcp': {} },
          HostConfig: {
            PortBindings: {
              '5000/tcp': [{ HostPort: '0' }]
            },
            NetworkMode: networkName
          },
          Env: ['PORT=5000']
        });
        
        await container.start();
        this.runningContainers[containerName] = container;
        
        const containerInfo = await container.inspect();
        const port = await this.getContainerPort(containerName);
        const portInfo = port ? `Port: ${port}` : 'Port: N/A';
        console.log(`✓ Started ${containerName} (ID: ${containerInfo.Id.substring(0, 12)}, ${portInfo})`);
      } catch (error) {
        console.error(`✗ Error starting ${containerName}: ${error.message}`);
      }
    }
  }

  // Get the exposed port for a container
  async getContainerPort(containerName) {
    try {
      const container = this.client.getContainer(containerName);
      const containerInfo = await container.inspect();
      
      // Check for port bindings (when using PortBindings)
      const ports = containerInfo.NetworkSettings?.Ports?.['5000/tcp'];
      if (ports && ports.length > 0 && ports[0].HostPort) {
        return ports[0].HostPort;
      }
      
      // Also check HostConfig.PortBindings as fallback
      const hostPorts = containerInfo.HostConfig?.PortBindings?.['5000/tcp'];
      if (hostPorts && hostPorts.length > 0 && hostPorts[0].HostPort) {
        return hostPorts[0].HostPort;
      }
      
      return null;
    } catch (error) {
      return null;
    }
  }

  // List all container ports
  async listContainerPorts() {
    console.log('\n📋 Container Ports:');
    console.log('─'.repeat(50));
    
    for (const containerName of Object.keys(this.runningContainers)) {
      const port = await this.getContainerPort(containerName);
      if (port) {
        console.log(`${containerName}: http://localhost:${port}`);
        console.log(`  Health check: curl http://localhost:${port}/health`);
      } else {
        console.log(`${containerName}: Port not available`);
      }
    }
    console.log('─'.repeat(50));
    console.log('\n Tip: Use NGINX load balancer on port 8080 for automatic routing\n');
  }


  // Check if a container is healthy
  async checkContainerHealth(containerName) {
    try {
      const container = this.client.getContainer(containerName);
      const containerInfo = await container.inspect();
      
      // Check if container is running
      if (containerInfo.State.Status !== 'running') {
        return false;
      }
      
      // Check health endpoint
      const port = await this.getContainerPort(containerName);
      if (port) {
        try {
          const response = await axios.get(`http://localhost:${port}/health`, {
            timeout: 2000
          });
          return response.status === 200;
        } catch (error) {
          return false;
        }
      }
      
      return false;
    } catch (error) {
      console.log(`  Warning: Could not check ${containerName}: ${error.message}`);
      return false;
    }
  }


  // Restart a container if it is nor working 
  async restartContainer(containerName) {
    console.log(`  🔄 Restarting ${containerName}...`);
    try {
      // Remove old container
      try {
        const oldContainer = this.client.getContainer(containerName);
        await oldContainer.remove({ force: true });
      } catch (error) {
        // Container doesn't exist, that's fine
      }
      
      // Start new container
      const networkName = 'mini-k8s-network';
      const container = await this.client.createContainer({
        Image: CONTAINER_IMAGE,
        name: containerName,
        ExposedPorts: { '5000/tcp': {} },
        HostConfig: {
          PortBindings: {
            '5000/tcp': [{ HostPort: '0' }]
          },
          NetworkMode: networkName
        },
        Env: ['PORT=5000']
      });
      
      await container.start();
      this.runningContainers[containerName] = container;
      
      const port = await this.getContainerPort(containerName);
      const portInfo = port ? `Port: ${port}` : 'Port: N/A';
      console.log(`  ✓ Restarted ${containerName} (${portInfo})`);
    } catch (error) {
      console.error(`  ✗ Error restarting ${containerName}: ${error.message}`);
    }
  }


  // Monitor containers if anyone is failed or stoped
  async monitorContainers() {
    console.log(`\n[3/4] Monitoring containers (checking every ${HEALTH_CHECK_INTERVAL / 1000}s)...`);
    console.log('Press Ctrl+C to stop\n');
    
    const intervalId = setInterval(async () => {
      for (const containerName of Object.keys(this.runningContainers)) {
        const isHealthy = await this.checkContainerHealth(containerName);
        if (!isHealthy) {
          console.log(`⚠ ${containerName} is not healthy!`);
          await this.restartContainer(containerName);
        }
      }
    }, HEALTH_CHECK_INTERVAL);
    

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\n\n[4/4] Shutting down orchestrator...');
      clearInterval(intervalId);
      await this.cleanup();
      process.exit(0);
    });
  }


  // Cleanup containers
  async cleanup() {
    console.log('Cleaning up containers...');
    for (const [containerName, container] of Object.entries(this.runningContainers)) {
      try {
        await container.stop();
        await container.remove();
        console.log(`✓ Stopped ${containerName}`);
      } catch (error) {
        console.log(`  Warning: Could not stop ${containerName}: ${error.message}`);
      }
    }
  }
}



// Main function
async function main() {
  console.log('='.repeat(50));
  console.log('Mini Kubernetes Orchestrator');
  console.log('='.repeat(50));
  
  const orchestrator = new MiniOrchestrator();
  
  try {
    // Test Docker connection first
    const connected = await orchestrator.checkDockerConnection();
    if (!connected) {
      process.exit(1);
    }
    
    await orchestrator.buildImage();
    await orchestrator.startContainers();
    
    // Show container ports after starting
    await orchestrator.listContainerPorts();
    
    await orchestrator.monitorContainers();
  } catch (error) {
    console.error(`\n✗ Error: ${error.message}`);
    if (error.message.includes('docker.sock') || error.message.includes('ENOENT') ||
        error.message.includes('connect')) {
      console.error('\nTip: You may need to add your user to the docker group:');
      console.error('   sudo usermod -aG docker $USER');
      console.error('   Then log out and log back in, or run: newgrp docker\n');
    }
    try {
      await orchestrator.cleanup();
    } catch (cleanupError) {
      // Ignore cleanup errors
    }
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = MiniOrchestrator;

