# Build: Node turns the React code into HTML, CSS and JavaScript. Build context: the root of the repository.
FROM node:24-alpine AS build
WORKDIR /app

# First only the package files: as long as they stay the same, Docker reuses this step. .npmrc turns off the
# install scripts of packages.
COPY client/package.json client/package-lock.json client/.npmrc ./
RUN npm ci

COPY client/ ./
RUN npm run build

# Run: only Nginx and the built files. This image doesn't run as root. Listens on port 8080.
FROM nginxinc/nginx-unprivileged:stable-alpine

# When the container starts, Nginx fills in API_URL and the DNS server in the configuration.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 NGINX_ENVSUBST_FILTER="^(API_URL|NGINX_LOCAL_RESOLVERS)$"
COPY client/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
