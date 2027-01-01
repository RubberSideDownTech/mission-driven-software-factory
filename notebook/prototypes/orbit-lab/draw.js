// Radial display adapter. Positions, landing preview, clears and phase come from Blood.
const colors = ["#7892af", "#a7ed98", "#ffc878", "#c8afff"];
const names = ["", "Arc", "Pair", "Elbow"];
const tau = Math.PI * 2;
const unit = tau / 12;

function petalPath(c, inner, outer, offset) {
    c.beginPath();
    c.arc(0, 0, outer, offset - unit / 2 + 0.012, offset + unit / 2 - 0.012);
    c.arc(0, 0, inner, offset + unit / 2 - 0.012, offset - unit / 2 + 0.012, true);
    c.closePath();
}

function dot(c, x, y, radius, color) {
    c.beginPath();
    c.arc(x, y, radius, 0, tau);
    c.fillStyle = color;
    c.fill();
}

function draw(canvas, state) {
    const c = canvas.getContext("2d");
    c.save();
    c.scale(canvas.width / 530, canvas.height / 530);
    c.clearRect(0,0,530,530);
    c.translate(265,265);
    dot(c,0,0,244,"#0d1725");
    c.lineJoin = "round";
    for (let n = 0; n < 60; n++) {
        const angle = unit * (n % 12) - Math.PI / 2;
        const radius = 57 + Math.floor(n / 12) * 36;
        const active = state.falling.includes(n);
        const ghost = !active && state.landing.includes(n);
        const color = active ? state.color : state.planted[n];
        const center = radius + 17;
        const px = Math.cos(angle) * center, py = Math.sin(angle) * center;
        petalPath(c,radius+1.5,radius+34,angle);
        c.fillStyle = color ? colors[color] : ghost ? "#324b50" : "#1d2c40";
        if (active) {
            c.shadowColor = colors[color];
            c.shadowBlur = 20;
        }
        c.fill();
        c.shadowBlur = 0;
        c.lineWidth = active ? 2.7 : ghost ? 2 : 0.8;
        c.strokeStyle = active ? "#ffffff" : ghost ? colors[state.color] : "#34465c";
        if (ghost) c.setLineDash([4,4]);
        c.stroke();
        c.setLineDash([]);
        if (color) {
            c.save();
            c.translate(px,py);
            c.rotate(angle);
            c.fillStyle = active ? "#244541" : "#24394e88";
            for (let k = 0; k < color; k++) {
                c.beginPath();
                c.ellipse(0,0,8,3.6,Math.PI * k / color,0,tau);
                c.fill();
            }
            if (active) dot(c,0,0,2.1,"white");
            c.restore();
        } else if (!ghost) dot(c,px,py,1.6,"#415165");
    }
    for (let i=0;i<60;i++) {
        const a=i*tau/60;
        dot(c,248*Math.sin(a),-248*Math.cos(a), i%5===0?2.6:1.2,
            i===0 ? "#ffdf95" : i%5===0 ? "#7797ad" : "#42536b");
    }
    c.beginPath();
    c.moveTo(-6,-262); c.lineTo(6,-262); c.lineTo(0,-254); c.closePath();
    c.fillStyle="#ffd185"; c.fill();
    dot(c,0,0,51,"#29433f");
    dot(c,0,0,48,"#132d30");
    for (let n=0;n<9;n++) {
        c.save(); c.rotate(n*tau/9);
        c.beginPath(); c.ellipse(0,-25,7,15,0,0,tau);
        c.fillStyle = n < state.rings * 3 ? "#b6f7a5" : "#50846d";
        c.fill(); c.restore();
    }
    dot(c,0,0,13,"#ffd185");
    dot(c,-3,-3,4,"#ffeda4");
    c.restore();
    const pos = state.falling.map(n => "band " + (1+Math.floor(n/12)) + ", spoke " + (1+n%12)).join("; ");
    canvas.setAttribute("aria-label", state.rings + " cleared. " + (pos || "No active piece"));
}

function previewIcon(shape) {
    const blocks = [[],[[2,9],[14,9],[26,9]],[[8,9],[20,9]],[[8,3],[20,3],[8,15]]][shape];
    return '<svg aria-hidden="true" viewBox="0 0 38 28" fill="'+colors[shape]+'">' +
        blocks.map(([x,y])=>'<rect rx="3" x="'+x+'" y="'+y+'" width="10" height="10"/>').join("") + '</svg>';
}
