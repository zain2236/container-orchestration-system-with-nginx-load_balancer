#!/usr/bin/env node
/**
 * Quick script to check if Docker is accessible
 */
const Docker = require('dockerode');
const fs = require('fs');
const path = require('path');
const os = require('os');

// Auto-detect Docker socket path
let socketPath = '/var/run/docker.sock'; // Default Linux socket

// Check for Docker Desktop socket
const dockerDesktopSocket = path.join(os.homedir(), '.docker/desktop/docker.sock');
if (fs.existsSync(dockerDesktopSocket)) {
  socketPath = dockerDesktopSocket;
  console.log('✓ Detected Docker Desktop\n');
} else if (process.env.DOCKER_HOST) {
  socketPath = process.env.DOCKER_HOST.replace('unix://', '');
}

const client = new Docker({ socketPath });

console.log('Checking Docker connection...\n');

client.ping()
  .then(() => {
    console.log('✓ Docker is accessible!');
    console.log('✓ You can run the orchestrator now: npm start\n');
    process.exit(0);
  })
  .catch((error) => {
    console.error('✗ Cannot connect to Docker!');
    console.error('Error:', error.message);
    console.error('\nPlease fix this by running one of the following:\n');
    console.error('1. Start Docker daemon:');
    console.error('   sudo systemctl start docker\n');
    console.error('2. Add your user to docker group:');
    console.error('   sudo usermod -aG docker $USER');
    console.error('   Then log out and log back in, or run: newgrp docker\n');
    console.error('3. Check Docker socket permissions:');
    console.error('   ls -l /var/run/docker.sock\n');
    process.exit(1);
  });

