/**
 * Simple Express backend app that runs inside Docker containers.
 * This is what the orchestrator will manage.
 */
const express = require('express');
const os = require('os');

const app = express();

// Get container hostname to identify each instance
const hostname = os.hostname();

app.get('/', (req, res) => {
  res.send(`Hello from container: ${hostname}\n`);
});

app.get('/health', (req, res) => {
  res.status(200).send('OK, The Express app is working Fine \n');
});

const port = process.env.PORT || 5000;
app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
});

