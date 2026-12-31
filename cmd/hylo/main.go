package main

import (
	"github.com/hardhacker/hylo/internal/cli"
	"github.com/skoowoo/axle"
)

func main() {
	axle.MaybeRunTrampoline()
	cli.Execute()
}
