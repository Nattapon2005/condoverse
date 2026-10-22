"use client";
import { Component, type ReactNode } from "react";
export class SceneBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode; poster?: string; modelUrls?: string[]; textureUrls?: string[] },
  { failed: boolean; retrying: boolean }
> {
  state = { failed: false, retrying: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  retry = async () => {
    this.setState({ retrying: true });
    try {
      const { clearViewAssets } = await import("./condo3d/retry-assets");
      clearViewAssets(this.props.modelUrls || [], this.props.textureUrls || []);
      this.setState({ failed: false, retrying: false });
    } catch {
      this.setState({ retrying: false });
    }
  };
  render() {
    return this.state.failed
      ? (
          <div className="loading scene-recovery">
            {this.props.poster && <img className="scene-recovery-poster" src={this.props.poster} alt="Residence preview" />}
            <div className="scene-recovery-content" role="alert">
            {this.props.fallback || <p className="notice">
              The 3D view could not load. You can continue using the residence
              lists and navigation.
            </p>}
            <button className="btn light" type="button" disabled={this.state.retrying} onClick={this.retry}>
              {this.state.retrying ? "Retrying…" : "Try 3D again"}
            </button>
            </div>
          </div>
        )
      : this.props.children;
  }
}
