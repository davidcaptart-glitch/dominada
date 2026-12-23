/* Dominada · almacenamiento en el móvil (IndexedDB). Base "dominada", separada de Táper aunque compartan dominio.
   - kv: claves sueltas ("estado", "borrador")
   - sesiones: una por entreno terminado, clave id, índice por fecha */

const NOMBRE = "dominada", VERSION_DB = 1;
let dbp = null;

function abrir() {
  if (dbp) return dbp;
  dbp = new Promise((ok, mal) => {
    const req = indexedDB.open(NOMBRE, VERSION_DB);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      if (!db.objectStoreNames.contains("sesiones")) db.createObjectStore("sesiones", { keyPath: "id" }).createIndex("fecha", "fecha");
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => mal(req.error);
  });
  return dbp;
}

async function tx(store, modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction(store, modo);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => ok(r && "result" in r ? r.result : undefined);
    t.onerror = () => mal(t.error);
    t.onabort = () => mal(t.error);
  });
}

export const leer = clave => tx("kv", "readonly", s => s.get(clave));
export const guardar = (clave, valor) => tx("kv", "readwrite", s => s.put(valor, clave));
export const borrar = clave => tx("kv", "readwrite", s => s.delete(clave));
export const guardarSesion = sesion => tx("sesiones", "readwrite", s => s.put(sesion));
export const sesiones = () => tx("sesiones", "readonly", s => s.getAll());

/** Pide al navegador que no borre los datos aunque falte espacio. */
export async function pedirPersistencia() {
  try {
    if (!navigator.storage?.persist) return null;
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch { return null; }
}

/* ---------- Copia de seguridad ---------- */
export async function copia() {
  return { app: "dominada", formato: 1, creada: new Date().toISOString(), estado: await leer("estado"), sesiones: await sesiones() };
}

export async function restaurar(datos) {
  if (!datos || datos.app !== "dominada" || !datos.estado) throw new Error("Este archivo no es una copia de Dominada.");
  await borrarTodo();
  await guardar("estado", datos.estado);
  for (const s of datos.sesiones || []) await guardarSesion(s);
}

export async function borrarTodo() {
  await tx("kv", "readwrite", s => s.clear());
  await tx("sesiones", "readwrite", s => s.clear());
}
