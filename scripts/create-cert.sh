#!/bin/bash

# Create HTTPS certificate for WebUSB development
# WebUSB requires a secure context (HTTPS)

echo "Creating self-signed certificate for WebUSB development..."

# Create certificates directory if it doesn't exist
mkdir -p certs

# Generate private key
openssl genrsa -out certs/key.pem 2048

# Generate certificate signing request
openssl req -new -key certs/key.pem -out certs/csr.pem -subj "/C=US/ST=CA/L=San Francisco/O=Development/OU=AxiDraw WebUSB/CN=localhost"

# Generate self-signed certificate
openssl x509 -req -days 365 -in certs/csr.pem -signkey certs/key.pem -out certs/cert.pem

# Create CA certificate for browser import
cp certs/cert.pem certs/CA.pem

echo "Certificate created successfully!"
echo ""
echo "To use HTTPS with your development server:"
echo "1. Import certs/CA.pem into your browser's trusted certificates"
echo "2. Use the certificate files in your HTTPS server configuration"
echo ""
echo "For Vite, update vite.config.js with:"
echo "server: {"
echo "  https: {"
echo "    key: fs.readFileSync('certs/key.pem'),"
echo "    cert: fs.readFileSync('certs/cert.pem')"
echo "  }"
echo "}"


