import { useEffect, useRef } from "react";
import Phaser from "phaser";

type TerritoryPoint = {
  code: string;
  mapX: number;
  mapY: number;
  ownerNation: "WEI" | "SHU" | "WU" | "QUN" | null;
};

type Props = {
  territories: TerritoryPoint[];
  selectedCode: string;
};

const NATION_COLORS: Record<string, number> = {
  WEI: 0x9aaec8,
  SHU: 0xb96555,
  WU: 0xc5a05c,
  QUN: 0x9d7caf,
  NEUTRAL: 0xc2b99f,
};

export default function PhaserWorldMap({ territories, selectedCode }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    class WorldMapScene extends Phaser.Scene {
      constructor() {
        super("world-isometric-map");
      }

      private polygon(g: Phaser.GameObjects.Graphics, points: number[], color: number, alpha = 1) {
        g.fillStyle(color, alpha);
        g.beginPath();
        g.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
        g.closePath();
        g.fillPath();
      }

      private line(g: Phaser.GameObjects.Graphics, points: Phaser.Math.Vector2[], color: number, width: number, alpha = 1) {
        if (points.length < 2) return;
        g.lineStyle(width, color, alpha);
        g.beginPath();
        g.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i += 1) g.lineTo(points[i].x, points[i].y);
        g.strokePath();
      }

      create() {
        const g = this.add.graphics().setDepth(0);
        const w = 1200;
        const h = 650;

        // A parchment-toned, relief-inspired Three Kingdoms landscape.
        this.polygon(g, [0,0,w,0,w,h,0,h], 0x25362f);
        this.polygon(g, [0,0,440,0,355,190,0,275], 0x3c5142);
        this.polygon(g, [120,0,650,0,570,160,310,260,0,330], 0x53634a, 0.78);
        this.polygon(g, [610,0,w,0,w,270,920,220,760,125], 0x465a45, 0.8);
        this.polygon(g, [0,420,260,345,480,410,680,340,920,430,w,350,w,h,0,h], 0x344b3c);
        this.polygon(g, [0,560,260,470,480,520,720,450,980,520,w,460,w,h,0,h], 0x293f35);

        // Layered mountain ridges, with lighter exposed faces for depth.
        const mountain = (x: number, y: number, scale: number) => {
          this.polygon(g, [x-92*scale,y+65*scale,x,y-92*scale,x+108*scale,y+65*scale], 0x293b34, 0.92);
          this.polygon(g, [x-45*scale,y-4*scale,x,y-92*scale,x+24*scale,y-4*scale,x+3*scale,y-19*scale], 0x9b9a78, 0.45);
          this.polygon(g, [x,y-92*scale,x+108*scale,y+65*scale,x+47*scale,y+30*scale], 0x1e302c, 0.58);
        };
        [[115,125,0.8],[300,85,1.05],[500,170,0.68],[820,95,1.1],[1050,180,0.8],[960,390,0.65],[180,410,0.7]].forEach(([x,y,s]) => mountain(x,y,s));

        // Long river bends. The blue-grey bands are deliberately broad and layered.
        const riverPoints: Phaser.Math.Vector2[] = [];
        for (let i = 0; i <= 40; i += 1) {
          const t = i / 40;
          riverPoints.push(new Phaser.Math.Vector2(80 + t * 1080, 310 + Math.sin(t * Math.PI * 2.2) * 92 + Math.sin(t * Math.PI * 5) * 23));
        }
        this.line(g, riverPoints, 0x172f35, 42, 0.72);
        this.line(g, riverPoints, 0x5e8990, 25, 0.9);
        this.line(g, riverPoints, 0x9bb4a5, 3, 0.38);

        const southernRiver: Phaser.Math.Vector2[] = [];
        for (let i = 0; i <= 30; i += 1) {
          const t = i / 30;
          southernRiver.push(new Phaser.Math.Vector2(30 + t * 1140, 525 - t * 125 + Math.sin(t * Math.PI * 3) * 24));
        }
        this.line(g, southernRiver, 0x1b3338, 20, 0.7);
        this.line(g, southernRiver, 0x668d8b, 10, 0.8);

        // Isometric field terraces and old trade roads.
        for (let i = 0; i < 12; i += 1) {
          const x = 40 + i * 102;
          this.polygon(g, [x,250,x+68,220,x+138,250,x+68,281], i % 2 ? 0x7b8159 : 0x697b55, 0.24);
        }
        const road = (points: number[]) => {
          const vectors: Phaser.Math.Vector2[] = [];
          for (let i = 0; i < points.length; i += 2) vectors.push(new Phaser.Math.Vector2(points[i], points[i+1]));
          this.line(g, vectors, 0x1d2925, 11, 0.48);
          this.line(g, vectors, 0xb5a27b, 4, 0.62);
        };
        road([65,180,220,235,390,215,535,290,700,270,865,345,1080,290]);
        road([180,475,340,420,490,455,650,405,825,445,1030,390]);

        // Forest clusters, each built from individual silhouettes to avoid a flat texture.
        const forest = (cx: number, cy: number, count: number, spread: number) => {
          for (let i = 0; i < count; i += 1) {
            const x = cx + Math.sin(i * 12.989) * spread;
            const y = cy + Math.cos(i * 7.17) * spread * 0.48;
            const r = 9 + (i % 4) * 3;
            g.fillStyle(0x172e27, 0.38); g.fillCircle(x+4,y+7,r+2);
            g.fillStyle(i % 2 ? 0x526b47 : 0x64764b, 0.9); g.fillCircle(x,y,r);
            g.fillStyle(0x89916a, 0.26); g.fillCircle(x-3,y-4,r*0.48);
          }
        };
        forest(80,345,17,105); forest(390,360,13,85); forest(760,160,15,90); forest(1090,485,18,100); forest(540,560,12,75);

        // Small ridges and contour marks reinforce the relief map language.
        for (let i = 0; i < 18; i += 1) {
          const x = 35 + i * 65;
          const y = 95 + (i % 5) * 83;
          g.lineStyle(1, 0xd2c49a, 0.16);
          g.strokeEllipse(x, y, 46 + (i % 3) * 12, 16 + (i % 4) * 4);
        }

        // Decorative map frame and compass rose.
        g.lineStyle(2, 0xc8b17f, 0.48);
        g.strokeRect(12, 12, w-24, h-24);
        g.lineStyle(1, 0xc8b17f, 0.25);
        g.strokeRect(20, 20, w-40, h-40);
        g.fillStyle(0xd5bd8b, 0.9);
        g.fillCircle(1132, 82, 4);
        this.polygon(g, [1132,35,1122,78,1132,69,1142,78], 0xd2bd91, 0.9);
        this.polygon(g, [1132,129,1122,86,1132,95,1142,86], 0x9b7650, 0.9);
        this.add.text(1132, 20, "北", { fontFamily: "serif", fontSize: "18px", color: "#e2d2ad" }).setOrigin(0.5).setDepth(2);
        this.add.text(1132, 145, "南", { fontFamily: "serif", fontSize: "12px", color: "#c6b58f" }).setOrigin(0.5).setDepth(2);

        // Server-provided territory coordinates become the map's city beacons.
        for (const territory of territories) {
          const x = Phaser.Math.Clamp(territory.mapX, 0, 100) / 100 * w;
          const y = Phaser.Math.Clamp(territory.mapY, 0, 100) / 100 * h;
          const color = NATION_COLORS[territory.ownerNation ?? "NEUTRAL"];
          const selected = territory.code === selectedCode;
          g.fillStyle(0x0b1713, 0.38); g.fillEllipse(x, y+9, selected ? 54 : 40, 15);
          g.fillStyle(color, selected ? 0.3 : 0.18); g.fillCircle(x, y, selected ? 27 : 20);
          g.lineStyle(selected ? 3 : 2, color, selected ? 0.95 : 0.62); g.strokeCircle(x, y, selected ? 18 : 13);
          g.fillStyle(color, 0.95); g.fillCircle(x, y, selected ? 5 : 3.5);
        }

        // Slow atmospheric glints; restrained to keep territory labels readable.
        for (let i = 0; i < 22; i += 1) {
          const mote = this.add.circle(Phaser.Math.Between(25, w-25), Phaser.Math.Between(25, h-25), Phaser.Math.FloatBetween(0.8, 1.8), 0xe1d0a6, 0.3).setDepth(3);
          this.tweens.add({ targets: mote, alpha: 0.04, y: mote.y-8, duration: Phaser.Math.Between(2600, 5200), yoyo: true, repeat: -1, delay: i*90, ease: "Sine.inOut" });
        }
      }
    }

    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: host,
      width: 1200,
      height: 650,
      backgroundColor: "#25362f",
      antialias: true,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 1200, height: 650 },
      render: { pixelArt: false, antialias: true, roundPixels: false },
      scene: [WorldMapScene],
      banner: false,
    });

    return () => game.destroy(true);
  }, [territories, selectedCode]);

  return <div ref={hostRef} className="phaser-world-map-canvas" aria-hidden="true" />;
}
