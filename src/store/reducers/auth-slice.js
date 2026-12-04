import { createSlice } from "@reduxjs/toolkit";
import { login } from "../actions/auth";

const initialState = {
  isLoggedIn: false,
  user: null,
  status: "idle",
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  extraReducers: (builder) => {
    builder.addCase(login.pending, (state) => {
      state.status = "loading";
    });
    builder.addCase(login.fulfilled, (state, action) => {
      state.isLoggedIn = true;
      state.user = action.payload;
      state.status = "succeeded";
    });
    builder.addCase(login.rejected, (state) => {
      state.isLoggedIn = false;
      state.user = null;
      state.status = "failed";
    });
  },
  reducers: {
    saveUserData: (state, action) => {
      state.user = action.payload.user;
      state.isLoggedIn = true;
      state.status = "succeeded";
    },
    logoutUser: (state) => {
      state.user = null;
      state.isLoggedIn = false;
      state.status = "idle";
    },
  },
});
export default authSlice.reducer;

export const { saveUserData, logoutUser } = authSlice.actions;