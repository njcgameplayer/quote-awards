import argparse
import base64
import csv
import os
from pathlib import Path
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

SALT_LEN = 16
NONCE_LEN = 12
PBKDF2_ITERATIONS = 300_000

def derive_key(password: str, salt: bytes) -> bytes:
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=PBKDF2_ITERATIONS).derive(password.encode("utf-8"))

def encrypt_value(plaintext:str, aesgcm:AESGCM) -> str:
    nonce = os.urandom(NONCE_LEN)
    ciphertext = aesgcm.encrypt(nonce, plaintext.encode("utf-8"), None)
    return base64.b64encode(nonce + ciphertext).decode("ascii")

def encrypt_tsv(tsv_file:Path, output_file:Path, passphrase:str):
    with tsv_file.open("r", encoding= "utf-8",newline="") as in_file:
        reader = csv.reader(in_file, delimiter="\t", quoting=csv.QUOTE_NONE)
        rows = list(reader)
        headerless_rows = rows[1:] #ignore header row
    values_to_encrypt = []
    for row in headerless_rows:
        values_to_encrypt.append(row[2:])
    values_to_encrypt = [item for sublist in values_to_encrypt for item in sublist if item] 
    values_to_encrypt = list(set(values_to_encrypt))
    salt = os.urandom(SALT_LEN)
    key = derive_key(passphrase,salt)
    aesgcm = AESGCM(key)
    encrypted_values = []
    for value in values_to_encrypt:
        encrypted_values.append(encrypt_value(value,aesgcm))
    new_rows = [rows[0]]
    for row in rows[1:]:
        id = row[0]
        quote = row[1]
        values = row[2:]
        new_values = []
        for value in values:
            if value in values_to_encrypt: 
                new_values.append(encrypted_values[values_to_encrypt.index(value)])
            else:
                new_values.append(value)
        new_rows.append([id,quote,*new_values])
    with output_file.open("w", encoding="utf-8",newline="")as out_file:
        writer = csv.writer(out_file, delimiter="\t",quoting=csv.QUOTE_NONE, lineterminator="\n")
        for row in new_rows:
            writer.writerow(row)

if __name__ == "__main__":
    parser = argparse.ArgumentParser("Encrypt the names the quotes tsv for privacy and removing spoilers")
    parser.add_argument("input_file", type=Path, help = "path of the unencrypted tsv file")
    parser.add_argument("output_dir", type=Path, help="directory for encypted tsv output")
    parser.add_argument("passphrase", type=str, help="passphrase to derive the aes-256 key for encryption")
    args = parser.parse_args()
    tsv_file = args.input_file
    if not tsv_file.exists():
        print("You didnt link a file dingus")
    if not args.output_dir.exists():
        args.output_dir.mkdir(parents=True , exists_ok=True)
    if args.passphrase == "":
        print("you forgot a passphrase dumbass")
    out_file = args.output_dir/tsv_file.name
    encrypt_tsv(tsv_file, out_file, args.passphrase)