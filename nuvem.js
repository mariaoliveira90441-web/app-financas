/* Sincronização entre aparelhos (Firebase). O app.js continua funcionando sozinho se isto não estiver configurado. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { configuracaoFirebase } from "./firebase-config.js";

const estaConfigurado = configuracaoFirebase.apiKey && !configuracaoFirebase.apiKey.startsWith("COLE");
if (estaConfigurado) iniciarNuvem();

function iniciarNuvem() {
  const aplicativo = initializeApp(configuracaoFirebase);
  const autenticacao = getAuth(aplicativo);
  const documento = doc(getFirestore(aplicativo), "financas", "compartilhado"); // todos os dados ficam neste documento
  let pararDeEscutar = null;

  window.nuvem = {
    entrar: (email, senha) => signInWithEmailAndPassword(autenticacao, email, senha),
    sair: () => signOut(autenticacao),
    salvar: dadosAtuais => setDoc(documento, { texto: JSON.stringify(dadosAtuais) })
      .catch(erro => window.avisarNuvem("Não consegui salvar na nuvem (" + erro.code + ")."))
  };

  onAuthStateChanged(autenticacao, usuario => {
    if (pararDeEscutar) { pararDeEscutar(); pararDeEscutar = null; }
    window.mostrarLogin(!usuario);
    if (!usuario) return;
    pararDeEscutar = onSnapshot(documento, retrato => {
      if (retrato.metadata.hasPendingWrites) return;               // ignora o que nós mesmos acabamos de salvar
      if (retrato.exists()) window.receberDadosDaNuvem(JSON.parse(retrato.data().texto));
      else window.nuvem.salvar(window.pegarDados());               // primeira vez: sobe o que já existe neste aparelho
    }, () => {
      signOut(autenticacao);
      setTimeout(() => window.mostrarLogin(true, "Esta conta não tem acesso aos dados."), 500);
    });
  });
}
