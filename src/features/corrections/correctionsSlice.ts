import { createSlice, type PayloadAction } from '@reduxjs/toolkit';


export type CorrectionStatus = 'new' | 'in_progress' | 'resolved';

export interface Correction {
  id: string;
  name: string;
  email: string;
  target: string;
  message: string;
  createdAt: string;
  status?: CorrectionStatus;
  adminReply?: string;
}

interface CorrectionsState {
  items: Correction[];
}

const initialState: CorrectionsState = {
  items: [],
};

const correctionsSlice = createSlice({
  name: 'corrections',
  initialState,
  reducers: {
    setCorrections(state, action: PayloadAction<Correction[]>) {
      state.items = action.payload;
    },
    addCorrection(state, action: PayloadAction<Correction>) {
      state.items.unshift({
        ...action.payload,
        status: 'new',
      });
    },

    updateCorrection(
      state,
      action: PayloadAction<{
        id: string;
        status?: CorrectionStatus;
        adminReply?: string;
      }>,
    ) {
      const correction = state.items.find((item) => item.id === action.payload.id);

      if (!correction) {
        return;
      }

      if (action.payload.status) {
        correction.status = action.payload.status;
      }

      if (action.payload.adminReply !== undefined) {
        correction.adminReply = action.payload.adminReply;
      }

    },

    deleteCorrection(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
  },
});

export const { setCorrections, addCorrection, updateCorrection, deleteCorrection } =
  correctionsSlice.actions;

export default correctionsSlice.reducer;
