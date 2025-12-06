# Mini Kubernetes Simulator

A simple, beginner-friendly Kubernetes-like orchestrator built with Node.js and Docker.

## What This Project Does

This project simulates a mini Kubernetes system with three main components:

1. **Node.js Orchestrator** - Manages Docker containers (starts, monitors, restarts)
2. **NGINX Load Balancer** - Distributes traffic across containers
3. **Express Backend App** - Simple app that runs inside containers

## Project Structure

```
.
├── app.js              # Express backend application
├── Dockerfile          # Docker image for the Express app
├── orchestrator.js     # The mini Kubernetes orchestrator
├── nginx.conf          # NGINX load balancer configuration
├── start_nginx.sh      # Helper script to start NGINX
├── docker-compose.yml  # Alternative: use docker-compose (optional)
├── package.json        # Node.js dependencies
└── README.md          # This file
```

## How It Works

### 1. Orchestrator (`orchestrator.py`)

The orchestrator does three simple things:
- **Starts containers**: Creates 3 Docker containers running the Flask app
- **Checks health**: Every 5 seconds, checks if containers are running
- **Restarts containers**: If a container stops, it automatically restarts it

### 2. Express Backend (`app.js`)

A tiny Express app that:
- Responds to HTTP requests
- Shows which container handled the request
- Has a `/health` endpoint for health checks

### 3. NGINX Load Balancer (`nginx.conf`)

Simple NGINX configuration that:
- Listens on port 80
- Distributes requests across all running containers (round-robin)

## Setup & Running

### Prerequisites

- Docker installed and running
- Node.js 18+ installed
- npm (comes with Node.js)

### Step 0: Check Docker Access (Recommended)

Before starting, make sure Docker is accessible:

```bash
npm run check-docker
```

If this fails, see the [Troubleshooting](#troubleshooting) section below.

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Run the Orchestrator

```bash
npm start
```

Or directly:

```bash
node orchestrator.js
```

This will:
1. Build the Docker image for the Express app
2. Start 3 containers
3. Begin monitoring them

### Step 3: Check Container Ports

The orchestrator will show container ports when starting. To check ports again in another terminal:

```bash
npm run list-ports
```

Or manually:

```bash
docker ps
```

Then test individual containers:

```bash
# Replace <PORT> with the actual port number from the output
curl http://localhost:<PORT>/health
curl http://localhost:<PORT>/
```

**Example:**
```bash
# If container-1 is on port 32768:
curl http://localhost:32768/health
curl http://localhost:32768/
```

### Step 4: Run NGINX Load Balancer (Optional)

In a new terminal, start NGINX:

**Method 1: Using npm script (Recommended)**
```bash
npm run start-nginx
```

**Method 2: Using the script directly**
```bash
./start-nginx.sh
```

**Method 3: Manual Docker command**

```bash
# Create network (orchestrator creates this too, but just in case)
docker network create mini-k8s-network 2>/dev/null || true

# Start NGINX
docker run -d \
  --name mini-k8s-nginx \
  --network mini-k8s-network \
  -p 8080:80 \
  -v $(pwd)/nginx.conf:/etc/nginx/nginx.conf:ro \
  nginx:alpine
```

### Step 5: Verify NGINX is Running

Check NGINX status and port:
```bash
npm run check-nginx
```

This will show:
- ✅ Container status
- 📊 Port mapping (should be `8080:80`)
- 🧪 HTTP connection test

### Step 6: Test the Load Balancer

```bash
curl http://localhost:8080/
curl http://localhost:8080/health
```

You should see different container hostnames on each request (round-robin load balancing)!

**Note:** Make sure the orchestrator is running first so the containers exist.

## NGINX Port Information

**NGINX is exposed on:**
- **Host Port:** `8080` (accessible from your computer)
- **Container Port:** `80` (internal NGINX port)
- **Mapping:** `8080:80` means port 8080 on your host → port 80 in the container

**Access URLs:**
- Main endpoint: `http://localhost:8080/`
- Health check: `http://localhost:8080/health`

**If port 8080 doesn't work:**
1. Check if NGINX is running: `npm run check-nginx`
2. Check port mapping: `docker port mini-k8s-nginx`
3. Check if port is in use: `netstat -tlnp | grep 8080` or `ss -tlnp | grep 8080`
4. View NGINX logs: `docker logs mini-k8s-nginx`

## Testing Container Restart

To test that the orchestrator restarts containers:

1. Find a running container:
   ```bash
   docker ps
   ```

2. Stop a container:
   ```bash
   docker stop mini-k8s-container-1
   ```

3. Watch the orchestrator automatically restart it!

## Stopping Everything

Press `Ctrl+C` in the orchestrator terminal to stop everything gracefully.

Or manually:

```bash
docker stop $(docker ps -q --filter "name=mini-k8s-container")
docker stop mini-k8s-nginx  # if running
```

## How It's Different from Real Kubernetes

This is a **simplified simulation**:
- ✅ Starts containers
- ✅ Monitors health
- ✅ Auto-restarts
- ❌ No pod abstractions
- ❌ No networking complexity
- ❌ No scheduling algorithms
- ❌ No persistent storage

It's just the core concepts made super simple!

## Troubleshooting

**Docker connection error (`connect ENOENT /var/run/docker.sock`)?**

This means your user doesn't have permission to access Docker. Fix it with:

1. **Check if Docker is running:**
   ```bash
   docker ps
   ```
   If this fails, start Docker:
   ```bash
   sudo systemctl start docker
   ```

2. **Add your user to the docker group:**
   ```bash
   sudo usermod -aG docker $USER
   ```

3. **Apply the changes (choose one):**
   - **Option A:** Log out and log back in
   - **Option B:** Run this command in your terminal:
     ```bash
     newgrp docker
     ```

4. **Verify it works:**
   ```bash
   npm run check-docker
   ```
   Or test manually:
   ```bash
   docker ps
   ```

5. **Then try running the orchestrator again:**
   ```bash
   npm start
   ```

**Port already in use?**
- Stop other containers using those ports
- Or change the port numbers in the code

**Container won't start?**
- Check Docker logs: `docker logs mini-k8s-container-1`
- Make sure the image built successfully

## License

MIT License - Feel free to use and modify!

