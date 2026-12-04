export const apiURL = "";

export const api = {

  //================Auth================
  loginApi: () => {
    return {
      url: `${apiURL}/auth`,
      method: "post",
    };
  },
};
