import {createContext,useContext} from "react";
export const Rights=createContext<Record<string,string>>({});
export const useRights=()=>useContext(Rights);
export const roleNames:Record<string,string>={ADMIN:"Admin",EMPLOYEE:"Nhân viên",COORDINATOR:"Điều phối cuộc họp",LEADER:"Ban lãnh đạo",CHAIRMAN:"Chủ tịch",CHAIR_ASSISTANT:"Trợ lý Chủ tịch"};
