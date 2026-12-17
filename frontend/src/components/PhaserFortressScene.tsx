import { useEffect, useRef } from "react";
import Phaser from "phaser";

type Props = { compact?: boolean };

export default function PhaserFortressScene({ compact = false }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    class FortressScene extends Phaser.Scene {
      constructor() {
        super("fortress-2.5d");
      }

      private polygon(g: Phaser.GameObjects.Graphics, points: number[], color: number, alpha = 1) {
        const vectors: Phaser.Types.Math.Vector2Like[] = [];
        for (let i = 0; i < points.length; i += 2) vectors.push({ x: points[i], y: points[i + 1] });
        g.fillStyle(color, alpha);
        g.beginPath();
        g.moveTo(vectors[0].x, vectors[0].y);
        for (let i = 1; i < vectors.length; i += 1) g.lineTo(vectors[i].x, vectors[i].y);
        g.closePath();
        g.fillPath();
      }

      private rect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number, alpha = 1) {
        g.fillStyle(color, alpha);
        g.fillRect(x, y, w, h);
      }

      create() {
        const g = this.add.graphics();
        g.setDepth(0);

        // Distant sky, sun and layered mountain silhouettes.
        this.rect(g, 0, 0, 1440, 500, 0x77786c);
        this.polygon(g, [0, 0, 1440, 0, 1440, 230, 1260, 170, 1110, 225, 940, 120, 790, 230, 635, 145, 470, 232, 315, 125, 150, 230, 0, 170], 0x626c68);
        this.polygon(g, [0, 0, 1440, 0, 1440, 275, 1290, 210, 1160, 275, 1010, 185, 850, 285, 690, 205, 530, 290, 360, 205, 210, 285, 0, 230], 0x4d5b55);
        g.fillStyle(0xe2c79a, 0.36);
        g.fillCircle(1120, 105, 52);
        g.fillStyle(0xf2d9a7, 0.11);
        g.fillCircle(1120, 105, 76);

        // Rolling terrain and the distant road.
        this.polygon(g, [0, 290, 220, 255, 430, 292, 650, 250, 860, 290, 1080, 250, 1260, 285, 1440, 250, 1440, 500, 0, 500], 0x68644f);
        this.polygon(g, [0, 365, 260, 328, 520, 365, 790, 326, 1070, 360, 1280, 325, 1440, 345, 1440, 500, 0, 500], 0x414b40);
        this.polygon(g, [610, 500, 690, 330, 760, 330, 920, 500], 0x9a886b, 0.8);
        this.polygon(g, [660, 500, 710, 337, 742, 337, 855, 500], 0xb6a17c, 0.36);

        // A shallow moat and stone causeway create a stronger foreground depth plane.
        this.polygon(g, [0, 432, 230, 420, 420, 442, 610, 428, 820, 443, 1040, 421, 1440, 438, 1440, 500, 0, 500], 0x253f40, 0.92);
        this.polygon(g, [0, 448, 230, 437, 420, 459, 610, 445, 820, 460, 1040, 438, 1440, 455, 1440, 500, 0, 500], 0x456c68, 0.64);
        g.lineStyle(2, 0xa9c2a7, 0.28);
        for (let i = 0; i < 9; i += 1) {
          const x = 30 + i * 166;
          g.beginPath(); g.moveTo(x, 463 + (i % 2) * 8); g.lineTo(x + 72, 458 + (i % 2) * 8); g.strokePath();
        }
        // Raised bridge aligns with the gate opening; individual stone slabs catch the light.
        this.polygon(g, [630, 500, 674, 390, 766, 390, 820, 500], 0x514d40, 1);
        this.polygon(g, [650, 500, 688, 397, 752, 397, 800, 500], 0x9a896a, 1);
        this.polygon(g, [665, 500, 700, 400, 740, 400, 785, 500], 0xb5a17d, 0.55);
        g.lineStyle(2, 0x3a3a30, 0.62);
        for (let i = 0; i < 5; i += 1) {
          const y = 420 + i * 17;
          const inset = i * 7;
          g.beginPath(); g.moveTo(688 - inset, y); g.lineTo(752 + inset, y); g.strokePath();
        }

        // Soft cast shadows establish depth between foreground and walls.
        g.fillStyle(0x101512, 0.3);
        g.fillEllipse(720, 420, 1320, 115);
        g.fillEllipse(720, 345, 650, 46);

        // Outer fortress wall, stone courses and crenellations.
        this.rect(g, 0, 282, 1440, 126, 0x746d5d);
        this.rect(g, 0, 282, 1440, 17, 0xb5a58b);
        this.rect(g, 0, 300, 1440, 108, 0x665f52);
        g.lineStyle(2, 0x302f29, 0.22);
        for (let y = 315; y < 405; y += 26) {
          g.beginPath(); g.moveTo(0, y); g.lineTo(1440, y - 17); g.strokePath();
        }
        for (let x = 22; x < 1440; x += 58) {
          g.beginPath(); g.moveTo(x, 302); g.lineTo(x, 408); g.strokePath();
        }
        this.rect(g, 0, 272, 1440, 10, 0xc5b598);
        for (let x = 18; x < 1440; x += 72) this.rect(g, x, 258, 38, 28, 0xaaa087);

        // Flanking watchtowers.
        const tower = (x: number, y: number, scale: number) => {
          g.fillStyle(0x111714, 0.26); g.fillEllipse(x + 62 * scale, y + 145 * scale, 180 * scale, 24 * scale);
          this.rect(g, x + 22 * scale, y + 44 * scale, 80 * scale, 112 * scale, 0x77705f);
          this.rect(g, x + 30 * scale, y + 52 * scale, 64 * scale, 104 * scale, 0x9a8b72);
          this.polygon(g, [x, y + 48 * scale, x + 62 * scale, y, x + 126 * scale, y + 48 * scale, x + 112 * scale, y + 55 * scale, x + 62 * scale, y + 22 * scale, x + 13 * scale, y + 55 * scale], 0x303633);
          this.rect(g, x - 3 * scale, y + 45 * scale, 132 * scale, 9 * scale, 0x252c29);
          for (let i = 0; i < 3; i += 1) this.rect(g, x + (38 + i * 20) * scale, y + 80 * scale, 8 * scale, 20 * scale, 0x343a36);
        };
        tower(130, 122, 1.05);
        tower(1170, 112, 1.05);

        // Central gatehouse: layered roof planes, masonry and deep gate opening.
        this.rect(g, 555, 175, 330, 145, 0x756e5e);
        this.rect(g, 575, 194, 290, 126, 0x9b8b71);
        this.polygon(g, [505, 190, 720, 58, 940, 190, 908, 204, 720, 105, 540, 204], 0x343a36);
        this.polygon(g, [525, 190, 720, 82, 920, 190, 890, 198, 720, 112, 555, 198], 0x4d4c43);
        this.rect(g, 510, 190, 420, 12, 0x252c29);
        this.polygon(g, [635, 320, 635, 257, 720, 207, 805, 257, 805, 320], 0x1b2220);
        this.polygon(g, [650, 320, 650, 260, 720, 220, 790, 260, 790, 320], 0x101715);
        this.rect(g, 698, 228, 44, 92, 0x71352d);
        for (let y = 246; y < 310; y += 22) this.rect(g, 698, y, 44, 3, 0xc5a879);
        g.lineStyle(3, 0xc6a978, 0.8);
        g.beginPath(); g.moveTo(720, 58); g.lineTo(720, 34); g.strokePath();
        g.fillStyle(0xc6a978); g.fillTriangle(720, 30, 712, 42, 728, 42);

        // Foreground barracks and workshops.
        const workshop = (x: number, y: number, w: number) => {
          this.rect(g, x + 14, y + 40, w - 28, 74, 0x756b58);
          this.rect(g, x + 23, y + 49, w - 46, 65, 0x95836a);
          this.polygon(g, [x, y + 45, x + w / 2, y, x + w, y + 45, x + w - 15, y + 53, x + w / 2, y + 17, x + 15, y + 53], 0x303733);
          this.rect(g, x + w * 0.43, y + 72, w * 0.14, 42, 0x34342c);
        };
        workshop(155, 245, 190);
        workshop(1060, 250, 190);

        // Roof tile courses, timber beams, doors and lanterns make compounds legible.
        const roofDetail = (x: number, y: number, width: number) => {
          for (let row = 0; row < 4; row += 1) {
            const inset = row * 8;
            g.lineStyle(1, 0x9c9279, 0.32);
            g.beginPath(); g.moveTo(x + inset, y + 15 + row * 7); g.lineTo(x + width - inset, y + 15 + row * 7); g.strokePath();
          }
          g.lineStyle(2, 0x171f1c, 0.8);
          g.beginPath(); g.moveTo(x + 12, y + 47); g.lineTo(x + width - 12, y + 47); g.strokePath();
          this.rect(g, x + width * 0.45, y + 64, width * 0.1, 48, 0x282b25);
          this.rect(g, x + width * 0.47, y + 68, width * 0.06, 44, 0x9e8058, 0.5);
        };
        roofDetail(155, 245, 190);
        roofDetail(1060, 250, 190);
        for (const [x, y] of [[365, 300], [1070, 306], [875, 300]] as const) {
          this.rect(g, x, y, 5, 34, 0x2c3028);
          g.fillStyle(0xd5a85f, 0.9); g.fillCircle(x + 2, y + 9, 5);
          g.fillStyle(0xf2d28e, 0.22); g.fillCircle(x + 2, y + 9, 11);
          const lanternGlow = this.add.ellipse(x + 2, y + 9, 28, 28, 0xf2c875, 0.13).setDepth(3);
          const lanternFlame = this.add.ellipse(x + 2, y + 9, 5, 9, 0xffdf91, 0.82).setDepth(4);
          this.tweens.add({
            targets: lanternGlow,
            alpha: { from: 0.08, to: 0.22 },
            scale: { from: 0.88, to: 1.18 },
            duration: 820 + x % 4 * 170,
            yoyo: true,
            repeat: -1,
            ease: "Sine.inOut",
          });
          this.tweens.add({
            targets: lanternFlame,
            alpha: { from: 0.62, to: 0.96 },
            scaleY: { from: 0.82, to: 1.16 },
            duration: 430 + x % 3 * 130,
            yoyo: true,
            repeat: -1,
            ease: "Sine.inOut",
          });
        }

        // Banners on tall poles; cloth is gently animated by a low-amplitude tween.
        const addBanner = (x: number, y: number, mirror = false) => {
          const pole = this.add.rectangle(x, y + 95, 5, 190, 0x3b352b).setDepth(4);
          const cloth = this.add.graphics().setDepth(4);
          cloth.fillStyle(0x762f29, 1);
          cloth.fillPoints([
            { x: x + (mirror ? -4 : 4), y },
            { x: x + (mirror ? -82 : 82), y: y + 13 },
            { x: x + (mirror ? -72 : 72), y: y + 105 },
            { x: x + (mirror ? -4 : 4), y: y + 92 },
          ], true);
          cloth.lineStyle(2, 0xd0b27d, 0.55);
          cloth.strokePoints([
            { x: x + (mirror ? -4 : 4), y: y + 18 },
            { x: x + (mirror ? -66 : 66), y: y + 29 },
            { x: x + (mirror ? -58 : 58), y: y + 43 },
          ]);
          this.tweens.add({ targets: cloth, angle: mirror ? -1.5 : 1.5, duration: 1700, yoyo: true, repeat: -1, ease: "Sine.inOut" });
          return pole;
        };
        addBanner(470, 112);
        addBanner(970, 118, true);

        // Small guards and spear silhouettes to give the wall a lived-in scale.
        const guard = (x: number, y: number, scale = 1) => {
          g.fillStyle(0x202725, 0.95);
          g.fillCircle(x, y - 26 * scale, 8 * scale);
          this.rect(g, x - 10 * scale, y - 17 * scale, 20 * scale, 38 * scale, 0x29312d);
          this.rect(g, x - 15 * scale, y + 18 * scale, 10 * scale, 28 * scale, 0x202725);
          this.rect(g, x + 5 * scale, y + 18 * scale, 10 * scale, 28 * scale, 0x202725);
          g.lineStyle(3 * scale, 0x302e27, 1);
          g.beginPath(); g.moveTo(x + 15 * scale, y - 8 * scale); g.lineTo(x + 22 * scale, y - 64 * scale); g.strokePath();
          g.fillStyle(0x9c8b6b); g.fillTriangle(x + 22 * scale, y - 70 * scale, x + 17 * scale, y - 59 * scale, x + 27 * scale, y - 59 * scale);
        };
        guard(385, 358, 0.9);
        guard(1050, 352, 0.9);
        guard(600, 302, 0.55);
        guard(840, 302, 0.55);

        // Trees, grass clumps and foreground stones.
        for (const [x, y, s] of [[72, 438, 1], [1305, 423, 1.1], [1370, 445, 0.8], [1010, 448, 0.65], [300, 450, 0.7]] as const) {
          g.lineStyle(4 * s, 0x333b31, 1);
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3 * s, y - 34 * s); g.strokePath();
          g.lineStyle(3 * s, 0x3c4937, 1);
          g.beginPath(); g.moveTo(x - 2 * s, y - 12 * s); g.lineTo(x - 17 * s, y - 29 * s); g.moveTo(x - 2 * s, y - 18 * s); g.lineTo(x + 13 * s, y - 37 * s); g.strokePath();
        }

        // Drifting clouds and chimney smoke add restrained environmental motion.
        const cloud = (x: number, y: number, speed: number, alpha: number) => {
          const c = this.add.container(x, y).setDepth(1).setAlpha(alpha);
          const cloudG = this.add.graphics();
          cloudG.fillStyle(0xe1d6c0, 0.22);
          cloudG.fillEllipse(0, 0, 112, 20);
          cloudG.fillCircle(-25, -5, 15);
          cloudG.fillCircle(-4, -12, 20);
          cloudG.fillCircle(20, -5, 14);
          c.add(cloudG);
          this.tweens.add({ targets: c, x: x + 90, duration: speed, repeat: -1, yoyo: true, ease: "Sine.inOut" });
        };
        cloud(170, 90, 22000, 0.45);
        cloud(820, 72, 28000, 0.3);

        for (const [x, y] of [[285, 235], [1155, 238]] as const) {
          const smoke = this.add.circle(x, y, 8, 0xcac4b2, 0.18).setDepth(2);
          this.tweens.add({ targets: smoke, y: y - 35, alpha: 0, scale: 2.3, duration: 3600, repeat: -1, delay: x * 2, onRepeat: () => { smoke.setPosition(x, y); smoke.setAlpha(0.18); smoke.setScale(1); } });
        }

        // Atmospheric dust motes in front of the fortress.
        for (let i = 0; i < 18; i += 1) {
          const mote = this.add.circle(Phaser.Math.Between(0, 1440), Phaser.Math.Between(250, 480), Phaser.Math.FloatBetween(1, 2), 0xe1c58e, 0.28).setDepth(6);
          this.tweens.add({ targets: mote, y: mote.y - Phaser.Math.Between(12, 34), alpha: 0, duration: Phaser.Math.Between(2600, 5200), repeat: -1, yoyo: true, delay: Phaser.Math.Between(0, 2500) });
        }
      }
    }

    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: host,
      width: 1440,
      height: 500,
      backgroundColor: "#626c68",
      transparent: false,
      antialias: true,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 1440, height: 500 },
      render: { pixelArt: false, antialias: true, roundPixels: false },
      scene: [FortressScene],
      banner: false,
    });

    return () => game.destroy(true);
  }, []);

  return <div ref={hostRef} className={`phaser-fortress-canvas ${compact ? "is-compact" : ""}`} aria-label="Thành trì Hoa Linh dựng bằng Phaser 2.5D" role="img" />;
}
