/** A browser that already signed in: its random id and the login it used (normalized). */
export interface IKnownDevice {
  id: string;
  login: string;
}

export interface ISessionTokenPayload {
  sub: string;
  ver: number;
}
