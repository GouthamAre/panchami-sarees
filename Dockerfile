FROM node:24-alpine
WORKDIR /app
COPY worker/ worker/
COPY drizzle/ drizzle/
COPY server.mjs .
RUN mkdir -p /data && chown node:node /data
USER node
CMD ["node","server.mjs"]
