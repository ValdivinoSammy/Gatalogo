function abrirBanco() {
  const pedido = indexedDB.open("gatalogoRPG", 2);

  pedido.onupgradeneeded = () => {
    const banco = pedido.result;

    if (!banco.objectStoreNames.contains("fichas")) {
      banco.createObjectStore("fichas", { keyPath: "id" });
    }

    if (!banco.objectStoreNames.contains("colecoes")) {
      banco.createObjectStore("colecoes", { keyPath: "id" });
    }
  };

  return pedido;
}


export function salvarFicha(ficha, atualizar = false) {
  return new Promise((resolve, reject) => {
    const pedido = abrirBanco();

    pedido.onerror = () => reject(pedido.error);

    pedido.onsuccess = () => {
      const banco = pedido.result;
      const transacao = banco.transaction("fichas", "readwrite");

      transacao.oncomplete = () => {
        banco.close();
        resolve();
      };

      transacao.onabort = () => {
        banco.close();
        reject(transacao.error);
      };

      const colecao = transacao.objectStore("fichas");

      if (atualizar) {
        colecao.put(ficha);
      } else {
        colecao.add(ficha);
      }
    };
  });
}

export function listarFichas() {
  return new Promise((resolve, reject) => {
    const pedido = abrirBanco();

    pedido.onerror = () => reject(pedido.error);

    pedido.onsuccess = () => {
      const banco = pedido.result;
      const transacao = banco.transaction("fichas", "readonly");
      const consulta = transacao.objectStore("fichas").getAll();

      transacao.oncomplete = () => {
        banco.close();
        resolve(consulta.result);
      };

      transacao.onabort = () => {
        banco.close();
        reject(transacao.error);
      };
    };
  });
}

export function excluirFicha(id) {
  return excluirRegistro("fichas", id);
}

export function excluirColecao(id) {
  return excluirRegistro("colecoes", id);
}

function excluirRegistro(espaco, id) {
  return new Promise((resolve, reject) => {
    const pedido = abrirBanco();

    pedido.onerror = () => reject(pedido.error);

    pedido.onsuccess = () => {
      const banco = pedido.result;
      const transacao = banco.transaction(espaco, "readwrite");

      transacao.oncomplete = () => {
        banco.close();
        resolve();
      };

      transacao.onabort = () => {
        banco.close();
        reject(transacao.error);
      };

      transacao.objectStore(espaco).delete(id);
    };
  });
}


export function listarColecoes() {
  return new Promise((resolve, reject) => {
    const pedido = abrirBanco();

    pedido.onerror = () => reject(pedido.error);

    pedido.onsuccess = () => {
      const banco = pedido.result;
      const transacao = banco.transaction("colecoes", "readonly");
      const consulta = transacao.objectStore("colecoes").getAll();

      transacao.oncomplete = () => {
        banco.close();
        resolve(consulta.result);
      };

      transacao.onabort = () => {
        banco.close();
        reject(transacao.error);
      };
    };
  });
}

export function salvarColecao(colecao) {
  return new Promise((resolve, reject) => {
    const pedido = abrirBanco();

    pedido.onerror = () => reject(pedido.error);

    pedido.onsuccess = () => {
      const banco = pedido.result;
      const transacao = banco.transaction("colecoes", "readwrite");

      transacao.oncomplete = () => {
        banco.close();
        resolve();
      };

      transacao.onabort = () => {
        banco.close();
        reject(transacao.error);
      };

      transacao.objectStore("colecoes").put(colecao)
    };
  });
}