FROM node:22-alpine
WORKDIR /app
COPY server.mjs nucleo.mjs caixas.mjs ./
ENV PORT=8787 DADOS=/dados
RUN mkdir -p /dados && chown node:node /dados
VOLUME /dados
EXPOSE 8787
USER node
CMD ["node", "server.mjs"]
