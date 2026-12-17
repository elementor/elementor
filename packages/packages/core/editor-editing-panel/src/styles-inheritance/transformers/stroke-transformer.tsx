import * as React from 'react';
import { type ReactNode } from 'react';
import { createTransformer } from '@elementor/editor-canvas';
import { Box } from '@elementor/ui';

type Stroke = {
	width?: ReactNode;
	color?: ReactNode;
};

export const strokeTransformer = createTransformer( ( value: Stroke ) => {
	if ( ! value ) {
		return null;
	}

	const { width, color } = value;

	return (
		<Box component="span" display="inline-flex" alignItems="center" gap={ 0.5 } whiteSpace="nowrap">
			{ width }
			{ color }
		</Box>
	);
} );
