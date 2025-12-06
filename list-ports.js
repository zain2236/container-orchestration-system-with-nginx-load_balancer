#!/usr/bin/env node
/**
 * Helper script to list all container ports
 */
const Docker = require('dockerode');
const fs = require('fs');
const path = require('path');
const os = require('os');

// Auto-detect Docker socket path
let socketPath = '/var/run/docker.sock';
const dockerDesktopSocket = path.join(os.homedir(), '.docker/desktop/docker.sock');
if (fs.existsSync(dockerDesktopSocket)) {
  socketPath = dockerDesktopSocket;
} else if (process.env.DOCKER_HOST) {
  socketPath = process.env.DOCKER_HOST.replace('unix://', '');
}

const client = new Docker({ socketPath });

async function listPorts() {
  try {
    const containers = await client.listContainers({
      filters: { name: ['mini-k8s-container'] }
    });

    if (containers.length === 0) {
      console.log('No mini-k8s containers found.');
      console.log('Run the orchestrator first: npm start\n');
      process.exit(0);
    }

    console.log('\n📋 Container Ports:\n');
    console.log('─'.repeat(60));

    for (const container of containers) {
      const containerInfo = await client.getContainer(container.Id).inspect();
      const containerName = containerInfo.Name.replace('/', '');
      
      // Get port from NetworkSettings
      const ports = containerInfo.NetworkSettings?.Ports?.['5000/tcp'];
      let port = null;
      
      if (ports && ports.length > 0 && ports[0].HostPort) {
        port = ports[0].HostPort;
      } else {
        // Try HostConfig.PortBindings
        const hostPorts = containerInfo.HostConfig?.PortBindings?.['5000/tcp'];
        if (hostPorts && hostPorts.length > 0 && hostPorts[0].HostPort) {
          port = hostPorts[0].HostPort;
        }
      }

      const status = containerInfo.State.Status;
      const statusIcon = status === 'running' ? '✓' : '✗';

      if (port) {
        console.log(`${statusIcon} ${containerName}`);
        console.log(`   URL:      http://localhost:${port}`);
        console.log(`   Health:   curl http://localhost:${port}/health`);
        console.log(`   Status:   ${status}`);
      } else {
        console.log(`${statusIcon} ${containerName}`);
        console.log(`   Port:     Not exposed (using Docker network)`);
        console.log(`   Status:   ${status}`);
        console.log(`   Tip:      Access via NGINX on port 8080`);
      }
      console.log('');
    }

    console.log('─'.repeat(60));
    console.log('\n💡 Quick Test:');
    console.log('   curl http://localhost:8080/          # Via NGINX (if running)');
    console.log('   docker ps                             # See all containers\n');

  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

listPorts();

