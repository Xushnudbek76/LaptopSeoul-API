import { ViewGroup } from "../enums/view.enum";

export interface View {
  _id: string;
  memberId: string;
  viewRefId: string;
  viewGroup: ViewGroup;
  createdAt: Date;
  updatedAt: Date;
}

export interface ViewInput {
  memberId: string;
  viewRefId: string;
  viewGroup: ViewGroup;
}
