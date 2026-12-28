import * as React from 'react';
import { Box, type BoxProps } from '@elementor/ui';

const MIN_CARD_WIDTH = 280;

const GRID_SX = {
	display: 'grid',
	gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${ MIN_CARD_WIDTH }px), 1fr))`,
	alignContent: 'start',
	gap: 2,
};

export function WidgetsGrid( props: BoxProps ) {
	return <Box { ...props } sx={ GRID_SX } />;
}
