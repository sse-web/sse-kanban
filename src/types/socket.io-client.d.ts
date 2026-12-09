
declare module "socket.io-client" {
  export interface Socket {
    connected: boolean;
    active: boolean;
    auth: Record<string, unknown>;

    id?: string;

    emit(event: string, ...args: any[]): this;

    on(
      event: string,
      listener: (...args: any[]) => void
    ): this;

    off(
      event: string,
      listener?: (...args: any[]) => void
    ): this;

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
