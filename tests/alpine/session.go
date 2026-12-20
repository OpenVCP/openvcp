// Test ramdisk only. Feed the real terminal prompt without exposing a password
// in argv, environment variables, command tracing or the serial console.
package main

import (
	"context"
	"crypto/rand"
	"fmt"
	"os"
	"os/exec"
	"time"

	"golang.org/x/crypto/bcrypt"
	"golang.org/x/sys/unix"
)

const secret = "/run/cli-test/password"

func check(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "session probe:", err)
		os.Exit(1)
	}
}

func main() {
	if os.Geteuid() == 0 || len(os.Args) != 2 {
		os.Exit(1)
	}
	switch os.Args[1] {
	case "prepare":
		password := []byte(rand.Text())
		hash, err := bcrypt.GenerateFromPassword(password, bcrypt.DefaultCost)
		check(err)
		f, err := os.OpenFile(secret, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		check(err)
		_, err = f.Write(password)
		check(err)
		check(f.Close())
		fmt.Println(string(hash))
	case "login":
		password, err := os.ReadFile(secret)
		check(err)
		check(os.Remove(secret))
		master, err := os.OpenFile("/dev/ptmx", os.O_RDWR|unix.O_NOCTTY, 0)
		check(err)
		defer master.Close()
		fd := int(master.Fd())
		check(unix.IoctlSetPointerInt(fd, unix.TIOCSPTLCK, 0))
		number, err := unix.IoctlGetInt(fd, unix.TIOCGPTN)
		check(err)
		slave, err := os.OpenFile(fmt.Sprintf("/dev/pts/%d", number), os.O_RDWR|unix.O_NOCTTY, 0)
		check(err)
		defer slave.Close()
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, "/usr/bin/ovc", "auth", "login", "boot-test")
		cmd.Stdin = slave
		cmd.Stderr = os.Stderr
		check(cmd.Start())
		// Wait until ReadPassword has switched the input terminal to no-echo.
		for {
			check(ctx.Err())
			term, err := unix.IoctlGetTermios(int(slave.Fd()), unix.TCGETS)
			check(err)
			if term.Lflag&unix.ECHO == 0 {
				break
			}
			time.Sleep(10 * time.Millisecond)
		}
		_, err = master.Write(append(password, '\n'))
		check(err)
		check(cmd.Wait())
	default:
		os.Exit(1)
	}
}
