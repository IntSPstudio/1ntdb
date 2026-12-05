"""Create a private CA and HTTPS certificate for trusted home-LAN access."""

from __future__ import annotations

import argparse
import ipaddress
from datetime import datetime, timedelta, timezone
from pathlib import Path
import socket

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID


def create_certificates(address: str, hostname: str, output_dir: Path) -> tuple[Path, Path, Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    ca_key_path = output_dir / "1ntdb-local-ca.key"
    ca_cert_path = output_dir / "1ntdb-local-ca.crt"
    server_key_path = output_dir / "1ntdb-server.key"
    server_cert_path = output_dir / "1ntdb-server.crt"
    if any(path.exists() for path in (ca_key_path, ca_cert_path, server_key_path, server_cert_path)):
        raise FileExistsError(f"Certificate files already exist in {output_dir}. Back them up or remove them before replacing.")

    now = datetime.now(timezone.utc)
    ca_key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    ca_name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "1ntdb Home Network Certificate Authority")])
    ca_cert = (x509.CertificateBuilder().subject_name(ca_name).issuer_name(ca_name)
        .public_key(ca_key.public_key()).serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5)).not_valid_after(now + timedelta(days=3650))
        .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
        .add_extension(x509.KeyUsage(digital_signature=True, key_encipherment=False,
            key_cert_sign=True, key_agreement=False, content_commitment=False,
            data_encipherment=False, crl_sign=True, encipher_only=False, decipher_only=False), critical=True)
        .sign(ca_key, hashes.SHA256()))

    server_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    server_name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, hostname or address)])
    names: list[x509.GeneralName] = [x509.IPAddress(ipaddress.ip_address(address))]
    if hostname:
        names.append(x509.DNSName(hostname))
    server_cert = (x509.CertificateBuilder().subject_name(server_name).issuer_name(ca_cert.subject)
        .public_key(server_key.public_key()).serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5)).not_valid_after(now + timedelta(days=825))
        .add_extension(x509.SubjectAlternativeName(names), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(x509.ExtendedKeyUsage([x509.oid.ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
        .sign(ca_key, hashes.SHA256()))

    ca_key_path.write_bytes(ca_key.private_bytes(serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    ca_cert_path.write_bytes(ca_cert.public_bytes(serialization.Encoding.PEM))
    server_key_path.write_bytes(server_key.private_bytes(serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    server_cert_path.write_bytes(server_cert.public_bytes(serialization.Encoding.PEM))
    return ca_cert_path, server_cert_path, server_key_path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ip", required=True, help="Fixed/reserved LAN IPv4 address used by other devices")
    parser.add_argument("--hostname", default=socket.gethostname(), help="LAN hostname included in the certificate")
    parser.add_argument("--output", type=Path, default=Path("private-data/tls"))
    args = parser.parse_args()
    ca, cert, key = create_certificates(args.ip, args.hostname, args.output)
    print(f"Install this public CA certificate as trusted on each home device: {ca}")
    print("Add these private settings to .env (do not commit the keys):")
    print("WEB_HOST=0.0.0.0")
    print(f"WEB_CERT_FILE={cert}")
    print(f"WEB_KEY_FILE={key}")
    print(f"Open https://{args.ip}:8000 after restarting the server.")


if __name__ == "__main__":
    main()
