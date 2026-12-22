import * as React from 'react';
import { createContext, useContext } from 'react';

const ControlHeaderEndContext = createContext< React.ReactNode >( null );

type ControlHeaderEndProviderProps = {
	content: React.ReactNode;
	children: React.ReactNode;
};

export function ControlHeaderEndProvider( { content, children }: ControlHeaderEndProviderProps ) {
	return <ControlHeaderEndContext.Provider value={ content }>{ children }</ControlHeaderEndContext.Provider>;
}

export function useControlHeaderEnd(): React.ReactNode {
	return useContext( ControlHeaderEndContext );
}
