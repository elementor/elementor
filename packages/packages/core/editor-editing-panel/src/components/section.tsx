import * as React from 'react';
import { type PropsWithChildren, type ReactNode, useEffect, useId, useRef } from 'react';
import { CollapseIcon, type CollapsibleValue, getCollapsibleValue, SectionRefContext } from '@elementor/editor-ui';
import { Collapse, Divider, ListItemButton, ListItemText, Stack } from '@elementor/ui';

import { useStateByElement } from '../hooks/use-state-by-element';

type Props = PropsWithChildren< {
	title: string;
	defaultExpanded?: boolean;
	titleEnd?: CollapsibleValue< ReactNode | string >;
	titleActions?: ReactNode;
	unmountOnExit?: boolean;
	action?: { component: ReactNode; onClick: () => void };
	// Opens the section and scrolls it into view, then calls `onRevealed`.
	reveal?: boolean;
	onRevealed?: () => void;
} >;

export function Section( {
	title,
	children,
	defaultExpanded = false,
	titleEnd,
	titleActions,
	unmountOnExit = true,
	action,
	reveal = false,
	onRevealed,
}: Props ) {
	const [ isOpen, setIsOpen ] = useStateByElement( title, !! defaultExpanded );
	const ref = useRef< HTMLElement >( null );
	const labelRef = useRef< HTMLDivElement >( null );
	const isDisabled = !! action;

	const onRevealedRef = useRef( onRevealed );
	const hasRevealedRef = useRef( false );

	onRevealedRef.current = onRevealed;

	// Runs once per reveal request, however often the section re-renders before the request is cleared.
	useEffect( () => {
		if ( ! reveal ) {
			hasRevealedRef.current = false;

			return;
		}

		if ( hasRevealedRef.current ) {
			return;
		}

		hasRevealedRef.current = true;

		if ( ! isDisabled && ! isOpen ) {
			setIsOpen( true );
		}

		labelRef.current?.scrollIntoView?.( { block: 'start' } );
		onRevealedRef.current?.();
	}, [ reveal, isDisabled, isOpen, setIsOpen ] );

	const handleClick = () => {
		if ( isDisabled ) {
			action?.onClick();
		} else {
			setIsOpen( ! isOpen );
		}
	};

	const id = useId();
	const labelId = `label-${ id }`;
	const contentId = `content-${ id }`;

	return (
		<>
			<ListItemButton
				ref={ labelRef }
				id={ labelId }
				aria-controls={ contentId }
				aria-label={ `${ title } section` }
				onClick={ handleClick }
				sx={ { '&:hover': { backgroundColor: 'transparent' } } }
			>
				<Stack direction="row" alignItems="center" justifyItems="start" flexGrow={ 1 } gap={ 0.5 }>
					<ListItemText
						secondary={ title }
						secondaryTypographyProps={ { color: 'text.primary', variant: 'caption', fontWeight: 'bold' } }
						sx={ { flexGrow: 0, flexShrink: 1, marginInlineEnd: 1 } }
					/>
					{ getCollapsibleValue( titleEnd, isOpen ) }
					{ titleActions && (
						<Stack
							direction="row"
							alignItems="center"
							onClick={ ( event: React.MouseEvent ) => event.stopPropagation() }
						>
							{ titleActions }
						</Stack>
					) }
				</Stack>
				{ action?.component }
				<CollapseIcon
					open={ isOpen }
					color="secondary"
					fontSize="tiny"
					disabled={ isDisabled }
					sx={ { ml: 1 } }
				/>
			</ListItemButton>
			<Collapse
				id={ contentId }
				aria-labelledby={ labelId }
				in={ isOpen }
				timeout="auto"
				unmountOnExit={ unmountOnExit }
			>
				<SectionRefContext.Provider value={ ref }>
					<Stack ref={ ref } gap={ 2.5 } p={ 2 } aria-label={ `${ title } section content` }>
						{ children }
					</Stack>
				</SectionRefContext.Provider>
			</Collapse>
			<Divider />
		</>
	);
}
