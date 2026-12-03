<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Builders;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

interface Style_Field {
	public function build(): array;
}
