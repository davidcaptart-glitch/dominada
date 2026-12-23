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

/** Sustituye todo en una sola transacción: o se guarda entero o se queda lo que había.
    Recibe lo que devuelve leerCopia (js/estado.js), ya comprobado. */
export const restaurar = ({ estado, sesiones }) => enTodo((kv, ses) => {
  kv.clear(); ses.clear();
  kv.put(estado, "estado");
  for (const s of sesiones) ses.put(s);
});

export const borrarTodo = () => enTodo((kv, ses) => { kv.clear(); ses.clear(); });

async function enTodo(fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction(["kv", "sesiones"], "readwrite");
    t.oncomplete = () => ok();
    t.onabort = () => mal(t.error || new Error("No se han podido guardar los datos. Los anteriores siguen igual."));
    try { fn(t.objectStore("kv"), t.objectStore("sesiones")); } catch (e) { t.abort(); mal(e); }
  });
}
