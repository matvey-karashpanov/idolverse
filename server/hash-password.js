import { randomBytes, scryptSync } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const readline = createInterface({ input: stdin, output: stdout });
const password = await readline.question('Введите новый пароль администратора: ');
readline.close();

if (password.length < 12) {
  console.error('Используйте пароль длиной не менее 12 символов.');
  process.exit(1);
}

const salt = randomBytes(16);
const hash = scryptSync(password, salt, 64);
console.log(`scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`);
