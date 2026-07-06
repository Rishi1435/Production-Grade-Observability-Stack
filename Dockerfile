FROM node:24-alpine

WORKDIR /usr/src/app

COPY package*.json ./

# Install production dependencies
RUN npm ci --only=production

COPY . .

EXPOSE 8080
EXPOSE 8081

CMD [ "npm", "start" ]
