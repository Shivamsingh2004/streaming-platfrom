FROM tiangolo/nginx-rtmp:latest

COPY stream-server/nginx.conf /etc/nginx/nginx.conf

RUN mkdir -p /tmp/hls

EXPOSE 1935
EXPOSE 8080
