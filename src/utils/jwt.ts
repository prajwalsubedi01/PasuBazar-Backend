import jwt, { SignOptions } from 'jsonwebtoken';

export interface TokenPayload {
  id: string;
  role: string;
}

export const generateToken = (payload: TokenPayload): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not defined');
  }
  let expiresIn: number | undefined | "7d" = '7d';
  if (process.env.JWT_EXPIRE) {
    const num = parseInt(process.env.JWT_EXPIRE, 10);
    if (!Number.isNaN(num)) {
      expiresIn = num;
    } else if (process.env.JWT_EXPIRE === '7d') {
      expiresIn = '7d';
    }
    // else: ignore invalid string, fallback to default
  }
  const options: SignOptions = {
    expiresIn
  };
  return jwt.sign(payload, secret, options);
};

export const verifyToken = (token: string): TokenPayload => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not defined');
  }
  return jwt.verify(token, secret) as TokenPayload;
};
