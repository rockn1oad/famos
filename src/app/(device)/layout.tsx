import { DeviceShell } from "./device-shell";

// The pages that open with no signal. Same wrapper as the rest of the app, but
// nothing here may read the session or any data on the server: the service
// worker saves these pages as they are.
export default function DeviceLayout({ children }: LayoutProps<"/">) {
  return <DeviceShell>{children}</DeviceShell>;
}
