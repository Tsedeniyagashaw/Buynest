import { createContext, useContext, useState } from "react";
import { useLocation } from "react-router-dom";

// Only these pages filter by the top bar's search box.
const SEARCHABLE = /^\/(admin\/(users|orders|products|sellers|deliverers|feedback|payments|inventory|reviews|subscribers)|seller\/(products|orders|payments|inventory|reviews))\/?$/;

const SearchContext = createContext();

export function SearchProvider({ children }) {
    const { pathname } = useLocation();
    // Text is remembered with its page, so it never carries over to the next one.
    const [typed, setTyped] = useState({ page: pathname, text: "" });
    if (typed.page !== pathname) setTyped({ page: pathname, text: "" });
    const search = typed.page === pathname ? typed.text : "";
    const setSearch = (text) => setTyped({ page: pathname, text });
    const searchable = SEARCHABLE.test(pathname);

    return (
        <SearchContext.Provider value={{ search, setSearch, searchable }}>
            {children}
        </SearchContext.Provider>
    );
}

export function useSearch() {
    return useContext(SearchContext);
}