package main

import (
	"github.com/hardhacker/hylo/internal/cli"
	"github.com/skoowoo/axle/agsh"
)

func main() {
	agsh.MaybeRunTrampoline()
	cli.Execute()
}
