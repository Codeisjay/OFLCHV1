#!/usr/bin/env node

/**
 * Generate self-signed SSL certificates for HTTPS support
 * This allows voice calling to work via getUserMedia() on local networks
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// Check if certificates already exist
const keyPath = path.join(__dirname, 'key.pem');
const certPath = path.join(__dirname, 'cert.pem');

if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  console.log('✅ SSL certificates already exist. Skipping generation.');
  process.exit(0);
}

console.log('🔐 Generating self-signed SSL certificates for HTTPS support...');

// Try to use openssl via node-forge as fallback if openssl CLI is not available
try {
  const forge = require('node-forge');
  const pki = forge.pki;
  
  console.log('Using node-forge to generate certificates...');
  
  // Generate key pair
  const keys = pki.rsa.generateKeyPair(2048);
  
  // Create certificate
  const cert = pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setFullYear(cert.validity.notAfter.getFullYear() + 1);
  
  // Set certificate attributes
  const attrs = [
    { name: 'commonName', value: 'localhost' },
    { name: 'organizationName', value: 'LAN Chat' },
    { name: 'organizationalUnitName', value: 'Development' },
    { name: 'countryName', value: 'US' }
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  
  // Self-sign
  cert.setExtensions([
    {
      name: 'basicConstraints',
      cA: true
    },
    {
      name: 'keyUsage',
      keyCertSign: true,
      digitalSignature: true,
      nonRepudiation: true,
      keyEncipherment: true,
      dataEncipherment: true
    },
    {
      name: 'extKeyUsage',
      serverAuth: true,
      clientAuth: true
    },
    {
      name: 'subjectAltName',
      altNames: [
        { type: 2, value: 'localhost' },
        { type: 2, value: '*.local' },
        { type: 7, ip: '127.0.0.1' },
        { type: 7, ip: '0.0.0.0' }
      ]
    }
  ]);
  
  cert.sign(keys.privateKey, forge.md.sha256.create());
  
  // Convert to PEM
  const keyPem = pki.privateKeyToPem(keys.privateKey);
  const certPem = pki.certificateToPem(cert);
  
  // Write files
  fs.writeFileSync(keyPath, keyPem);
  fs.writeFileSync(certPath, certPem);
  
  console.log('✅ SSL certificates generated successfully!');
  console.log(`📄 Private key: ${keyPath}`);
  console.log(`🔗 Certificate: ${certPath}`);
  
} catch (error) {
  if (error.code === 'MODULE_NOT_FOUND') {
    console.log('\n⚠️  node-forge not installed. Trying openssl command...\n');
    
    // Try openssl command
    const cmd = process.platform === 'win32' ? 'cmd' : 'sh';
    const args = process.platform === 'win32' 
      ? ['/c', `openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 365 -nodes -subj "/CN=localhost"`]
      : ['-c', `openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 365 -nodes -subj "/CN=localhost"`];
    
    const openssl = spawn(cmd, args, { cwd: __dirname, stdio: 'inherit' });
    
    openssl.on('close', (code) => {
      if (code === 0) {
        console.log('\n✅ SSL certificates generated successfully with openssl!');
      } else {
        console.error('\n❌ Failed to generate certificates. Please install openssl or node-forge.');
        process.exit(1);
      }
    });
  } else {
    console.error('❌ Error generating certificates:', error.message);
    process.exit(1);
  }
}
