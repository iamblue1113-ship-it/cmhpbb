module.exports = {
  apps: [
    {
      name: "order-review-schedule",
      script: "node_modules/next/dist/bin/next",
      args: "start --hostname 127.0.0.1 --port 3000",
      cwd: __dirname,
      env: {
        NODE_ENV: "production",
        PORT: "3000"
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: "300M"
    }
  ]
};
