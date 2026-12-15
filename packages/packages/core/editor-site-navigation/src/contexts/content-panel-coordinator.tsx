import * as React from 'react';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef } from 'react';

import { type Slug } from '../api/post';

export type ContentPanelSectionId = Slug | ( string & {} );

/** The section open in the panel, or `null` for the home screen. */
export type SiteContentView = ContentPanelSectionId | null;

type SectionHandlers = {
	setExpanded: ( expanded: boolean ) => void;
	startCreate: () => void;
};

type ContentPanelCoordinatorValue = {
	clearPendingCreate: () => void;
	registerSection: ( type: ContentPanelSectionId, handlers: SectionHandlers ) => void;
	requestCreate: ( type: ContentPanelSectionId ) => void;
	unregisterSection: ( type: ContentPanelSectionId ) => void;
};

const ContentPanelCoordinatorContext = createContext< ContentPanelCoordinatorValue | null >( null );

type ContentPanelCoordinatorProviderProps = {
	children: ReactNode;
	clearPendingCreateRef?: React.MutableRefObject< ( () => void ) | undefined >;
	onNavigateToSection?: ( type: ContentPanelSectionId ) => void;
};

export function ContentPanelCoordinatorProvider( {
	children,
	clearPendingCreateRef,
	onNavigateToSection,
}: ContentPanelCoordinatorProviderProps ) {
	const pendingCreateSectionRef = useRef< ContentPanelSectionId | null >( null );
	const sectionsRef = useRef( new Map< ContentPanelSectionId, SectionHandlers >() );

	const clearPendingCreate = useCallback( () => {
		pendingCreateSectionRef.current = null;
	}, [] );

	useEffect( () => {
		if ( ! clearPendingCreateRef ) {
			return;
		}

		clearPendingCreateRef.current = clearPendingCreate;

		return () => {
			clearPendingCreateRef.current = undefined;
		};
	}, [ clearPendingCreate, clearPendingCreateRef ] );

	const runPendingCreate = useCallback( ( type: ContentPanelSectionId, handlers: SectionHandlers ) => {
		if ( pendingCreateSectionRef.current !== type ) {
			return;
		}

		pendingCreateSectionRef.current = null;
		handlers.setExpanded( true );
		handlers.startCreate();
	}, [] );

	const registerSection = useCallback(
		( type: ContentPanelSectionId, handlers: SectionHandlers ) => {
			sectionsRef.current.set( type, handlers );
			runPendingCreate( type, handlers );
		},
		[ runPendingCreate ]
	);

	const unregisterSection = useCallback( ( type: ContentPanelSectionId ) => {
		sectionsRef.current.delete( type );

		if ( pendingCreateSectionRef.current === type ) {
			pendingCreateSectionRef.current = null;
		}
	}, [] );

	const requestCreate = useCallback(
		( type: ContentPanelSectionId ) => {
			onNavigateToSection?.( type );

			const handlers = sectionsRef.current.get( type );

			if ( handlers ) {
				handlers.setExpanded( true );
				handlers.startCreate();
				pendingCreateSectionRef.current = null;
				return;
			}

			pendingCreateSectionRef.current = type;
		},
		[ onNavigateToSection ]
	);

	const value = useMemo(
		() => ( {
			clearPendingCreate,
			registerSection,
			requestCreate,
			unregisterSection,
		} ),
		[ clearPendingCreate, registerSection, requestCreate, unregisterSection ]
	);

	return (
		<ContentPanelCoordinatorContext.Provider value={ value }>{ children }</ContentPanelCoordinatorContext.Provider>
	);
}

export function useContentPanelCoordinator() {
	const context = useContext( ContentPanelCoordinatorContext );

	if ( ! context ) {
		throw new Error(
			'The `useContentPanelCoordinator()` hook must be used within a `<ContentPanelCoordinatorProvider />`'
		);
	}

	return context;
}
