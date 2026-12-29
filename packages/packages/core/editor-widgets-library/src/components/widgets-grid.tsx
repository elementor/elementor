import * as React from 'react';
import { Box, type BoxProps } from '@elementor/ui';

import { CARD_WIDTH, GRID_GAP } from '../consts';

const GRID_SX = {
	display: 'grid',
	gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${ CARD_WIDTH }px), 1fr))`,
	alignContent: 'start',
	gap: `${ GRID_GAP }px`,
};

export function WidgetsGrid( props: BoxProps ) {
	return <Box { ...props } sx={ GRID_SX } />;
}
