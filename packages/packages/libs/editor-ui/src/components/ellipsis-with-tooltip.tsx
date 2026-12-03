import * as React from 'react';
import { useEffect, useState } from 'react';
import { Box, Tooltip } from '@elementor/ui';

type EllipsisWithTooltipProps< T extends React.ElementType > = {
	maxWidth?: React.CSSProperties[ 'maxWidth' ];
	maxLines?: number;
	title: string;
	as?: T;
} & React.ComponentProps< T >;

export const EllipsisWithTooltip = < T extends React.ElementType >( {
	maxWidth,
	maxLines = 1,
	title,
	as,
	...props
}: EllipsisWithTooltipProps< T > ) => {
	const isMultiline = maxLines > 1;
	const [ setRef, isOverflowing ] = useIsOverflowing( isMultiline );

	const content = (
		<Content maxWidth={ maxWidth } maxLines={ maxLines } ref={ setRef } as={ as } { ...props }>
			{ title }
		</Content>
	);

	if ( isOverflowing ) {
		return (
			<Tooltip title={ title } placement="top">
				{ content }
			</Tooltip>
		);
	}

	return content;
};

type ContentProps< T extends React.ElementType > = React.PropsWithChildren<
	Omit< EllipsisWithTooltipProps< T >, 'title' >
>;

const Content = React.forwardRef(
	< T extends React.ElementType >(
		{ maxWidth, maxLines = 1, as: Component = Box, ...props }: ContentProps< T >,
		// forwardRef loses the typing when using generic components.
		ref: unknown
	) => (
		<Component
			ref={ ref }
			position="relative"
			{ ...props }
			style={ { ...getTruncationStyle( maxLines ), maxWidth } }
		/>
	)
);

function getTruncationStyle( maxLines: number ): React.CSSProperties {
	if ( maxLines > 1 ) {
		return {
			overflow: 'hidden',
			display: '-webkit-box',
			WebkitBoxOrient: 'vertical',
			WebkitLineClamp: maxLines,
			whiteSpace: 'normal',
			overflowWrap: 'anywhere',
		};
	}

	return { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
}

const useIsOverflowing = ( isMultiline: boolean ) => {
	const [ el, setEl ] = useState< HTMLElement | null >( null );
	const [ isOverflowing, setIsOverflown ] = useState( false );

	useEffect( () => {
		const observer = new ResizeObserver( ( [ { target } ] ) => {
			setIsOverflown(
				isMultiline ? target.scrollHeight > target.clientHeight : target.scrollWidth > target.clientWidth
			);
		} );

		if ( el ) {
			observer.observe( el );
		}

		return () => {
			observer.disconnect();
		};
	}, [ el, isMultiline ] );

	return [ setEl, isOverflowing ] as const;
};
