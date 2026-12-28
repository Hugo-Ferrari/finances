import { AuthLogin, CreateUsuario, UpdateUsuario, Usuario } from "./../types/auth";
import api from "./api";
import { desativarPush } from "./push.service";

export const login = async (
  data: AuthLogin,
): Promise<{ mensagem: string; usuario?: Usuario }> => {
  const response = await api.post("/auth/login", data);
  return response.data;
};

export const encerrarSessao = async () => {
  // Antes de sair, porque cancelar exige a sessão. Se falhar, sai do mesmo jeito.
  await desativarPush().catch(() => undefined);
  await api.post("/auth/logout");
};

export const cadastro = async (data: CreateUsuario) => {
  const response = await api.post("/usuario", data);

  return response.data;
};

export const buscarUsuario = async () => {
  const response = await api.get("/usuario");
  return response.data;
};

export const atualizarUsuario = async (data: UpdateUsuario) => {
  const response = await api.patch("/usuario", data);
  return response.data;
};

/** Apaga a conta e todos os dados do usuário. Exige a senha atual. */
export const excluirConta = async (senha: string) => {
  const response = await api.delete("/usuario", { data: { senha } });
  return response.data;
};
