# Deployment Guide: Docker Hub & Data Persistence

This guide explains how to push your application to Docker Hub and ensure your data (database and images) remains safe when updating the server.

## 1. Pushing to Docker Hub

Follow these steps to upload your image to your Docker Hub repository.

### Prerequisites
- A Docker Hub account.
- Docker installed and running on your machine.

### Steps
1. **Login to Docker Hub**:
   ```bash
   docker login
   ```

2. **Build and Tag your image**:
   Replace `<your-username>` with your Docker Hub username. 
   > [!IMPORTANT]
   > You must pass the `VITE_API_URL` during build so the frontend knows where the API is.
   ```bash
   docker build --build-arg VITE_API_URL=/api -t <your-username>/cafeteria-connect:latest .
   ```

3. **Push the image**:
   ```bash
   docker push <your-username>/cafeteria-connect:latest
   ```

---

## 2. Pulling and Updating on the Server

When you are on your main server, use `docker-compose` to pull the new version and restart.

> [!TIP]
> Make sure your `docker-compose.yml` has the `image: <your-username>/cafeteria-connect:latest` line!

```bash
# Pull the latest image from Docker Hub
docker-compose pull

# Recreate the container with the new image
docker-compose up -d
```

### If you are building locally (on your laptop):
If you make code changes and want to see them immediately in Docker without pushing to the Hub:
```bash
docker-compose up -d --build
```

---

## 3. How Data is Kept (Persistence)

Your `docker-compose.yml` is already configured for **Persistence**. It uses Docker **Volumes** to store data outside the container.

### Why this works:
- **Database**: The MongoDB data is stored in a volume named `mongo_data`. When the container stops or is deleted, this volume stays on the server's disk.
- **Uploads**: All slider images and menu item photos are stored in `uploads_data`.

### Important Notes:
- **Do NOT delete the volumes**: Avoid running `docker-compose down -v` (the `-v` flag deletes the data). Use `docker-compose down` or simply `docker-compose stop` instead.
- **Backup**: It is recommended to periodically back up the folders where Docker stores these volumes (usually in `/var/lib/docker/volumes/` on Linux).

---

## 4. Production Tips
- **JWT Secret**: Change the `JWT_SECRET` in `docker-compose.yml` to a long, random string.
- **MongoDB Security**: For a public server, consider adding a username and password to your MongoDB service.
