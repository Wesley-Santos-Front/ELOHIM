
// Lê a variável do ambiente do Vite ou usa a URL base como fallback
const API_URL = import.meta.env.VITE_API_URL;

 const usuario = "MinisElohim";
 const senha = "Elohim@2027";

async function criarUsuario() {
  try {
    const response = await fetch(`${API_URL}/cadasHash`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usuario, senha }),
      credentials: "include",
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 404) {
      console.log("Rota /cadasHash não encontrada (verifique a URL e a porta).");
      return;
    }

    if (response.status === 400) {
      console.log("Preencha os campos obrigatórios:", data);
      return;
    }

    if (response.status === 201) {
      console.log("Usuário cadastrado com sucesso!", data);
      return;
    }

    if (response.status === 500) {
      console.log("Erro no servidor!", data);
      return;
    }

    console.log(`Status ${response.status}:`, data);
  } catch (error) {
    console.error("Erro ao conectar no backend:", error);
  }
}

criarUsuario();