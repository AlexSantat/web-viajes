export function crearViajes(db) {
  const leer = (fila) => fila && { id: fila.id, respuestas: JSON.parse(fila.respuestas) };
  return {
    listar: (usuarioId) =>
      db.prepare('SELECT id, respuestas FROM viajes WHERE usuario_id = ? ORDER BY id DESC').all(usuarioId).map(leer),
    // Solo devuelve el viaje si es de esa persona.
    ver: (usuarioId, id) =>
      leer(db.prepare('SELECT id, respuestas FROM viajes WHERE id = ? AND usuario_id = ?').get(id, usuarioId)),
    crear: (usuarioId, respuestas) =>
      Number(
        db.prepare('INSERT INTO viajes (usuario_id, respuestas) VALUES (?, ?)').run(usuarioId, JSON.stringify(respuestas))
          .lastInsertRowid,
      ),
    guardar(id, respuestas) {
      db.prepare('UPDATE viajes SET respuestas = ? WHERE id = ?').run(JSON.stringify(respuestas), id);
    },
  };
}
