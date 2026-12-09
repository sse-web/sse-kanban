declare module "socket.io-client" {
  export interface Socket {
    connected: boolean;
    active: boolean;
    auth: Record<string, unknown>;

    emit(event: string, ...args: unknown[]): this;
    connect(): this;
    disconnect(): this;
  }

  export function io(
    uri?: string,
    options?: Record<string, unknown>
  ): Socket;

  export function io(
    options?: Record<string, unknown>
  ): Socket;
}
