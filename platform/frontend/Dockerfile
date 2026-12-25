# syntax=docker/dockerfile:1.7@sha256:a57df69d0ea827fb7266491f2813635de6f17269be881f696fbfdf2d83dda33e
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS builder
WORKDIR /repo/platform/frontend
ARG CONTROL_OS_BUILD_REVISION=unreleased
ENV NEXT_PUBLIC_CONTROL_OS_BUILD_REVISION=$CONTROL_OS_BUILD_REVISION
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
COPY platform/frontend/package.json platform/frontend/package-lock.json ./
COPY platform/frontend/vendor ./vendor
RUN --mount=type=secret,id=build_ca_bundle,target=/run/secrets/build-ca.pem,required=false \
    if [ -s /run/secrets/build-ca.pem ]; then \
      NODE_EXTRA_CA_CERTS=/run/secrets/build-ca.pem npm ci; \
    else \
      npm ci; \
    fi
COPY docs /repo/docs
COPY data /repo/data
COPY mml /repo/mml
COPY labs /repo/labs
COPY research /repo/research
COPY platform/frontend/next.config.mjs platform/frontend/next-env.d.ts platform/frontend/postcss.config.js platform/frontend/tailwind.config.js platform/frontend/tsconfig.json ./
COPY platform/frontend/public ./public
COPY platform/frontend/src ./src
RUN npm run build
FROM nginx:alpine@sha256:7fc0fb4af7bf006aeb31aea88069976060f8f0a0a86b667126742cc17f4e31ae
COPY --from=builder /repo/platform/frontend/out /usr/share/nginx/html
COPY platform/frontend/nginx.conf /etc/nginx/nginx.conf
RUN chmod -R a+rX /usr/share/nginx/html && chmod 0644 /etc/nginx/nginx.conf
USER 101:101
ENTRYPOINT ["nginx"]
CMD ["-g","daemon off;"]
