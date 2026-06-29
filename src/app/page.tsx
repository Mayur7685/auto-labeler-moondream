"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  ArrowRight, Terminal, Layers, Play, Grid, 
  Cpu, Zap, Keyboard, Check, ShieldAlert
} from "lucide-react";

export default function LandingPage() {
  const [proxyStatus, setProxyStatus] = useState<"checking" | "online" | "offline">("checking");

  // Check if local VLM server is running on mount
  useEffect(() => {
    const checkProxy = async () => {
      try {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), 2000);
        
        const res = await fetch("/api/query", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image_url: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", // 1x1 spacer GIF
            question: "test",
            api_key: "test"
          }),
          signal: controller.signal
        });
        clearTimeout(id);
        
        if (res.status === 200) {
          setProxyStatus("online");
        } else {
          setProxyStatus("offline");
        }
      } catch (err) {
        setProxyStatus("offline");
      }
    };
    checkProxy();
  }, []);

  return (
    <div className="min-h-screen bg-[#09090b] text-[#fafafa] flex flex-col font-sans selection:bg-[#fafafa] selection:text-[#09090b]">
      
      {/* Premium Header */}
      <header className="border-b border-[#27272a] bg-[#09090b] px-6 py-4 flex items-center justify-between sticky top-0 z-40 max-w-[1400px] mx-auto w-full">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-md bg-[#ffffff] text-[#09090b] flex items-center justify-center font-black text-sm">
            MD
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wider uppercase text-[#ffffff]">
              Moondream Annotation Studio
            </h1>
            <p className="text-[10px] text-[#a1a1aa] uppercase tracking-widest mt-0.5">
              Local VLM Dataset Curator
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <span className="text-[10px] uppercase font-bold text-[#a1a1aa]">Local Server:</span>
            {proxyStatus === "checking" && (
              <span className="text-[10px] text-[#a1a1aa] uppercase flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#a1a1aa] animate-pulse"></span>
                Checking
              </span>
            )}
            {proxyStatus === "online" && (
              <span className="text-[10px] text-emerald-400 uppercase flex items-center gap-1 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Online (Port 2020)
              </span>
            )}
            {proxyStatus === "offline" && (
              <span className="text-[10px] text-amber-500 uppercase flex items-center gap-1 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                Setup Required
              </span>
            )}
          </div>
          <Link
            href="/studio"
            className="px-3.5 py-1.5 rounded-md bg-[#ffffff] hover:bg-[#e4e4e7] text-[#09090b] text-xs font-bold transition duration-150 flex items-center space-x-1"
          >
            <span>Launch Studio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center max-w-[900px] mx-auto">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full border border-[#27272a] bg-[#18181b] text-[#e4e4e7] text-[10px] font-bold uppercase tracking-wider mb-6 animate-in fade-in duration-500">
          <Zap className="w-3 h-3 text-[#ffffff]" />
          <span>Next-Gen Computer Vision Utility</span>
        </div>

        <h1 className="text-4xl md:text-6xl font-black tracking-tight text-white leading-none mb-6">
          The Local Dataset Studio <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-zinc-400 via-zinc-100 to-zinc-400">
            Powered by Local VLMs
          </span>
        </h1>

        <p className="text-sm md:text-base text-[#a1a1aa] max-w-[650px] leading-relaxed mb-10">
          Moondream Annotation Studio is a lightweight developer-first tool designed to build high-quality datasets locally. Drag-and-drop images, auto-detect labels using vision-language models, perform multi-perspective bounding box augmentations, and export split YOLO partitions.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-md">
          <Link
            href="/studio"
            className="w-full sm:w-auto px-8 py-3 rounded-lg bg-[#ffffff] hover:bg-[#e4e4e7] text-[#09090b] text-sm font-black tracking-wider uppercase transition shadow-lg flex items-center justify-center space-x-2"
          >
            <span>Enter Studio Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <a
            href="#quickstart"
            className="w-full sm:w-auto px-8 py-3 rounded-lg bg-[#18181b] hover:bg-[#27272a] text-[#fafafa] border border-[#27272a] text-sm font-bold tracking-wider uppercase transition flex items-center justify-center space-x-2"
          >
            <Terminal className="w-4 h-4" />
            <span>Setup Instructions</span>
          </a>
        </div>

        {/* Command block mockup */}
        <div className="w-full max-w-2xl bg-[#09090b] border border-[#27272a] rounded-xl p-4 mt-16 text-left font-mono text-xs text-[#a1a1aa]">
          <div className="flex items-center justify-between border-b border-[#27272a] pb-2 mb-3">
            <div className="flex space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#27272a]"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#27272a]"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#27272a]"></span>
            </div>
            <span className="text-[9px] uppercase tracking-widest text-[#71717a]">bash command console</span>
          </div>
          <div className="space-y-1 select-all">
            <p className="text-zinc-600"># 1. Run local model server (requires python and virtualenv)</p>
            <p className="text-white"><span className="text-[#a1a1aa]">$</span> ../spatial-robotic-simulator/.venv/bin/python server.py</p>
            <p className="text-[#a1a1aa] pt-1">Listening on http://localhost:2020 (Model: Moondream 2 / MPS optimized)</p>
            <p className="text-zinc-600 pt-2"># 2. Run local web dashboard</p>
            <p className="text-white"><span className="text-[#a1a1aa]">$</span> npm run dev</p>
          </div>
        </div>
      </section>

      {/* Divider */}
      <div className="w-full border-t border-[#27272a]"></div>

      {/* Feature Grid Section */}
      <section className="py-20 px-6 max-w-[1200px] mx-auto w-full">
        <h2 className="text-xs font-bold tracking-widest uppercase text-[#71717a] text-center mb-2">Designed for ML Engineers</h2>
        <h3 className="text-xl md:text-3xl font-bold text-center text-white mb-12">Built to accelerate annotation workflows</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1 */}
          <div className="p-6 bg-[#09090b] border border-[#27272a] hover:border-[#ffffff]/30 transition rounded-xl flex flex-col gap-3">
            <div className="w-8 h-8 rounded bg-[#18181b] border border-[#27272a] text-[#ffffff] flex items-center justify-center">
              <Cpu className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">VLM Autolabeling</h4>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              Auto-generate bounding boxes and class tags inside your browser. No manual polygon alignments required for standard target classes.
            </p>
          </div>

          {/* Card 2 */}
          <div className="p-6 bg-[#09090b] border border-[#27272a] hover:border-[#ffffff]/30 transition rounded-xl flex flex-col gap-3">
            <div className="w-8 h-8 rounded bg-[#18181b] border border-[#27272a] text-[#ffffff] flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">In-Browser Augmentations</h4>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              Create robust model training bases. Instantly apply flips, grayscale, blurring, and rotational coordinate transformations client-side.
            </p>
          </div>

          {/* Card 3 */}
          <div className="p-6 bg-[#09090b] border border-[#27272a] hover:border-[#ffffff]/30 transition rounded-xl flex flex-col gap-3">
            <div className="w-8 h-8 rounded bg-[#18181b] border border-[#27272a] text-[#ffffff] flex items-center justify-center">
              <Grid className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Custom Train / Val Splitting</h4>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              Define exact queue splits. Exports your images and labels directly into separate `train/` and `val/` directories, preventing training data leaks.
            </p>
          </div>

          {/* Card 4 */}
          <div className="p-6 bg-[#09090b] border border-[#27272a] hover:border-[#ffffff]/30 transition rounded-xl flex flex-col gap-3">
            <div className="w-8 h-8 rounded bg-[#18181b] border border-[#27272a] text-[#ffffff] flex items-center justify-center">
              <Keyboard className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Keyboard Navigation</h4>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              High-speed hotkey layout. Use Arrow keys to navigate image files, `W` to start bounding boxes, and `Delete` to remove labels.
            </p>
          </div>

          {/* Card 5 */}
          <div className="p-6 bg-[#09090b] border border-[#27272a] hover:border-[#ffffff]/30 transition rounded-xl flex flex-col gap-3">
            <div className="w-8 h-8 rounded bg-[#18181b] border border-[#27272a] text-[#ffffff] flex items-center justify-center">
              <Play className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Interactive Alignment Grid</h4>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              Maintain annotation consistency. Enable the coordinate alignment overlay grid to verify bounds match horizontal/vertical perspectives.
            </p>
          </div>

          {/* Card 6 */}
          <div className="p-6 bg-[#09090b] border border-[#27272a] hover:border-[#ffffff]/30 transition rounded-xl flex flex-col gap-3">
            <div className="w-8 h-8 rounded bg-[#18181b] border border-[#27272a] text-[#ffffff] flex items-center justify-center">
              <Check className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Class Distribution Tracker</h4>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              Analyze your dataset balance. Tracks total instance labels in real-time to prevent severe training bias before you export.
            </p>
          </div>
        </div>
      </section>

      {/* Divider */}
      <div className="w-full border-t border-[#27272a]"></div>

      {/* Setup Guide Section */}
      <section id="quickstart" className="py-20 px-6 max-w-[800px] mx-auto w-full">
        <h3 className="text-xl md:text-2xl font-bold text-center text-white mb-10 uppercase tracking-wide">Quickstart Guide</h3>
        
        <div className="flex flex-col gap-6">
          <div className="flex gap-4">
            <div className="w-6 h-6 rounded-full bg-[#18181b] border border-[#27272a] text-[#ffffff] font-bold text-xs flex items-center justify-center shrink-0">1</div>
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-white mb-1">Launch local proxy server</h4>
              <p className="text-xs text-[#a1a1aa] leading-relaxed mb-2">
                Open a new terminal window inside the workspace, configure the Python environment, and start the proxy module:
              </p>
              <pre className="p-3 bg-[#18181b] border border-[#27272a] rounded font-mono text-[11px] text-white select-all">
                cd /Users/mayurasodara/Desktop/moo-projects/moondream-labeler{"\n"}
                ../spatial-robotic-simulator/.venv/bin/python -u server.py
              </pre>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="w-6 h-6 rounded-full bg-[#18181b] border border-[#27272a] text-[#ffffff] font-bold text-xs flex items-center justify-center shrink-0">2</div>
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-white mb-1">Boot up the frontend</h4>
              <p className="text-xs text-[#a1a1aa] leading-relaxed mb-2">
                Start Next.js dev server on port 3000 to launch the dashboard:
              </p>
              <pre className="p-3 bg-[#18181b] border border-[#27272a] rounded font-mono text-[11px] text-white select-all">
                npm run dev
              </pre>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="w-6 h-6 rounded-full bg-[#18181b] border border-[#27272a] text-[#ffffff] font-bold text-xs flex items-center justify-center shrink-0">3</div>
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-white mb-1">Upload images & run auto-labeling</h4>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                Launch the studio dashboard at <a href="http://localhost:3000/studio" className="underline hover:text-white">http://localhost:3000/studio</a>, select images in the queue sidebar, click "Auto-Suggest Labels", and start the auto-detect pipeline.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#27272a] bg-[#09090b] text-[#71717a] py-6 text-center text-[10px] uppercase tracking-widest mt-auto">
        <span>© 2026 Moondream Annotation Studio. Designed for local machine learning curators.</span>
      </footer>

    </div>
  );
}
