FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

# O postinstall gera o Prisma e precisa do DATABASE_URL: aqui ele é gerado no build logo abaixo.
RUN npm ci --ignore-scripts

COPY . .

RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" npm run build

ENV NODE_ENV=production

EXPOSE 3001

CMD ["npm", "run", "start:prod"]