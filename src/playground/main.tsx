import { render } from "preact";
import { App2 } from "./App2";

// biome-ignore lint/style/noNonNullAssertion: playground bootstrap
render(<App2 />, document.getElementById("app")!);
